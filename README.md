# Feed Disclosures

Find sponsorship and affiliate wording in saved podcast and newsletter feeds. The Python CLI reads RSS 2.0 and Atom from disk and writes a CSV for manual review. There are no dependencies or network calls.

## Scan a feed without Python

Open the [browser scanner](https://timkeeeeeen.github.io/feed-disclosures/scan.html) and choose a saved UTF-8 RSS or Atom file. Export the matches and open the CSV in the review worksheet. The scanner processes one file locally, accepts up to 10 MB and stops if there are more than 5,000 matches. Use the CLI for larger batches. Both tools flag phrases for review, including possible denials of sponsorship.

## Try the included example

Use Python 3.10 or later. Run these commands in the project folder.

```sh
python3 disclosures.py sample.xml > review.csv
python3 -m unittest -v
```

The sample has two stories mentioning Example Labs. Only the first says “Sponsored by”. The CSV should contain a header and one row for *Choosing a message queue*.

## Review a publication

1. Save a publisher's public RSS or Atom file locally. Use only feeds you have permission to process.
2. Run `python3 disclosures.py issues.xml episodes.xml > review.csv`. Redirect to a new filename to keep previous exports.
3. Group rows by source URL. Open the original issue or episode notes, identify the brand and read the disclosure in context. The phrase “brought to you by” can refer to the publisher itself.
4. Compare your findings with [disclosed creator deals on B2B Influencers](https://b2binfluencer.marketing/sponsorships/). Check the [research methodology](https://b2binfluencer.marketing/methodology/) before combining the two sources. A disclosure alone says nothing about the amount paid.

Each row records the feed filename, original date, item title, source URL, signal type, matched wording and a short excerpt. Signal types are sponsor, partnership, affiliate and ad. A missing link leaves the source field blank. The CSV prefixes formula-like cells with an apostrophe.

## Review matches in your browser

Open the [review worksheet](https://timkeeeeeen.github.io/feed-disclosures/) or open `docs/index.html` locally with `review.js` beside it. Try the examples to see how a sentence denying sponsorship can still match the scanner.

Open `review.csv`, check the source and record the brand and evidence before changing the decision. Filtering by Unreviewed hides rows as you classify them. Export the full CSV to save your decisions and notes. Reopen the export to resume. The worksheet keeps your data in memory and accepts files up to 10 MB. Following a source link opens the publisher's website.

## Coverage and limits

The scanner looks for English phrases in titles, descriptions, summaries and content. It skips identical fields in the same item. Multiple phrases in one story may yield several rows. It does not transcribe audio, fetch linked pages, identify the sponsor automatically or detect every possible disclosure. A feed can include only part of an issue. A blank report does not rule out sponsorship.

Files over 10 MB, malformed XML and documents with DTDs are rejected. If a file fails, the CLI continues with the next one and exits with status 1. Check stderr before using a partial report.
