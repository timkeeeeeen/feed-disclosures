"""Turn sponsor disclosures in local RSS 2.0 or Atom files into a review CSV."""
import argparse
import csv
from html.parser import HTMLParser
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET

RULES = {
    "sponsor": r"\b(?:sponsored by|brought to you by|thanks to (?:our|the) sponsors?|our sponsor(?:s)?)\b|\bsponsors?\s*:|\bsponsored (?:post|content)\b|#sponsored\b",
    "partnership": r"\b(?:paid partnership|in partnership) with\b",
    "affiliate": r"\baffiliate (?:links?|disclosure|commission)\b|\b(?:earn|receive) (?:a )?(?:small )?commission\b",
    "ad": r"(?<!\w)#ad\b|\bpaid (?:advertisement|promotion)\b",
}
PATTERNS = {k: re.compile(v, re.I) for k, v in RULES.items()}
FIELDS = ["feed", "date", "title", "source", "signal", "phrase", "excerpt"]


class NoDTD(ET.TreeBuilder):
    def doctype(self, *args):
        raise ValueError("XML documents with DTDs are not accepted")


class Visible(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.hidden = 0

    def handle_starttag(self, tag, attrs):
        if tag in {"style", "script"}:
            self.hidden += 1

    def handle_endtag(self, tag):
        if tag in {"style", "script"}:
            self.hidden = max(0, self.hidden - 1)

    def handle_data(self, text):
        if not self.hidden:
            self.parts.append(text)


def plain(element):
    parser = Visible()
    parser.feed(" ".join(element.itertext()))
    parser.close()
    return " ".join(" ".join(parser.parts).split())


def tag(element):
    return element.tag.rsplit("}", 1)[-1].lower()


def source(item):
    for node in item:
        if tag(node) != "link" or node.get("rel", "alternate") != "alternate":
            continue
        url = (node.get("href") or node.text or "").strip()
        parsed = urlsplit(url)
        if parsed.scheme in ("http", "https") and parsed.hostname:
            return url
    return ""


def review(raw, name):
    root = ET.fromstring(raw, parser=ET.XMLParser(target=NoDTD()))
    if tag(root) not in {"rss", "feed"}:
        raise ValueError("expected RSS or Atom")
    for item in root.iter():
        if tag(item) not in {"item", "entry"}:
            continue
        fields = {tag(node): plain(node) for node in item}
        date = next((fields[k] for k in ("published", "pubdate", "updated") if fields.get(k)), "")
        title = fields.get("title", "")
        url = source(item)
        texts = [fields.get(k, "") for k in ("title", "encoded", "content", "description", "summary")]
        seen = set()
        for text in texts:
            if not text or text in seen:
                continue
            seen.add(text)
            for signal, pattern in PATTERNS.items():
                for match in pattern.finditer(text):
                    start, end = match.span()
                    yield [name, date, title, url, signal, match.group(), text[max(start-65, 0):end+115]]


def cell(text):
    return "'" + text if text.lstrip().startswith(("=", "+", "-", "@")) else text


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("feeds", nargs="+", type=Path)
    args = cli.parse_args()
    writer = csv.writer(sys.stdout)
    writer.writerow(FIELDS)
    failed = False
    for path in args.feeds:
        try:
            with path.open("rb") as stream:
                raw = stream.read(10_000_001)
            if len(raw) > 10_000_000:
                raise ValueError("feed exceeds 10 MB")
            for row in review(raw, path.name):
                writer.writerow(map(cell, row))
        except (OSError, ET.ParseError, ValueError, LookupError) as exc:
            print(f"{path}: {exc}", file=sys.stderr)
            failed = True
    return int(failed)


if __name__ == "__main__":
    sys.exit(main())
