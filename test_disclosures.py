import unittest
from disclosures import review, cell


def rows(body):
    return list(review(f"<rss><channel><item>{body}</item></channel></rss>", "demo.xml"))


class TestFeeds(unittest.TestCase):
    def test_rss(self):
        hit, = rows("<link>https://example.org/p</link><description>Sponsored by &lt;b&gt;North&lt;/b&gt;</description>")
        self.assertEqual(hit[3:], ["https://example.org/p", "sponsor", "Sponsored by", "Sponsored by North"])

    def test_atom(self):
        raw = """<feed xmlns="http://www.w3.org/2005/Atom"><entry>
        <link rel="self" href="https://example.org/api"/><link href="https://example.org/post"/>
        <content>Paid partnership with North. #ad</content></entry></feed>"""
        hits = list(review(raw, "demo.atom"))
        self.assertEqual([r[4] for r in hits], ["partnership", "ad"])
        self.assertEqual(hits[0][3], "https://example.org/post")

    def test_plain_mention(self):
        self.assertEqual(rows("<title>North #advice</title>"), [])

    def test_hidden(self):
        self.assertEqual(rows("<description><![CDATA[<script>Sponsored by</script>]]></description>"), [])

    def test_duplicate(self):
        self.assertEqual(len(rows("<description>Affiliate links</description><summary>Affiliate links</summary>")), 1)

    def test_empty_source(self):
        hit, = rows("<link>javascript:alert(1)</link><title>Our sponsor</title>")
        self.assertEqual(hit[3], "")

    def test_formula(self):
        self.assertEqual(cell(" =3"), "' =3")

    def test_dtd(self):
        with self.assertRaises(ValueError):
            list(review("<!DOCTYPE rss><rss/>", "x"))

    def test_wrong_document(self):
        with self.assertRaises(ValueError):
            list(review("<html/>", "x"))


if __name__ == "__main__":
    unittest.main()
