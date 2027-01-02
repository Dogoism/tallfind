"""Build the guides: /guides/ and one page per guide.

Each guide's copy is an HTML fragment in tools/guides/<slug>.html. This wraps it in the site's
page, adds the breadcrumb, the Article data and the sitemap entries, and fills a few short marks:
  [[ext:URL|text]]   a link to a retailer's own page, opening in a new tab, with no tracking
  [[y]] / [[n]]      a table cell for a length that was, or was not, confirmed
  [[def:Type]]       TallFind's own definition of a store type
  [[diagram]]        the inseam diagram
The build is deterministic: the same files in give the same pages out.
"""
import json
import re
import shutil
from html import escape
from pathlib import Path

import build_directories as cards
import build_store_pages as pages

ROOT = Path(__file__).resolve().parents[1]
SRC = Path(__file__).resolve().parent / "guides"
SITE = "https://tallfind.com"
GUIDES_DIR = "guides"
PUBLISHED = "2027-01-02"
MONTH_LABEL = "January 2027"

GUIDES = [
    {
        "slug": "how-to-measure-your-inseam",
        "title": "How to Measure Your Inseam at Home",
        "description": "Learn how to measure your inseam using a pair of trousers or a measuring tape, "
                       "and find longer jeans and trousers in your size.",
        "summary": "Two ways to find your number, with a diagram and a conversion chart.",
        "dated": "Published",
    },
    {
        "slug": "tall-vs-long-vs-big-and-tall",
        "title": "Tall vs Long vs Big & Tall: What’s the Difference?",
        "description": "Understand Tall, Long and Big & Tall clothing sizes with real retailer examples, "
                       "and learn which measurements to check before ordering.",
        "summary": "What each size label can mean, with retailer examples, and what to check.",
        "dated": "Published",
    },
    {
        "slug": "jeans-36-inch-inseam-and-longer",
        "title": "Where to Find Jeans With a 36 Inch Inseam and Longer",
        "description": "Find men’s and women’s jeans with verified longer inseams, including 36, 37, 38, 39 "
                       "and 40-inch options, with links to individual styles.",
        "summary": "The lengths we confirmed on named jeans, for men up to 40 inches and women up to 39.",
        "dated": "Checked",
    },
]
INDEX_TITLE = "Guides for tall shoppers"
INDEX_DESCRIPTION = ("Practical guides for tall men and women: how to measure your inseam, what Tall, Long and "
                     "Big & Tall mean, and where to find jeans with longer inseams.")

YES = '<td class="yes"><span aria-hidden="true">✓</span><span class="sr-only">Confirmed</span></td>'
NO = '<td class="no"><span class="sr-only">Not established</span></td>'


def _ext(match):
    url, text = match.group(1), match.group(2)
    if not url.startswith("https://") or "?" in url:
        raise ValueError(f"guide link must be a plain https URL: {url}")
    return (f'<a href="{escape(url)}" target="_blank" rel="noopener noreferrer">{text}'
            '<span class="sr-only"> (opens in new tab)</span></a>')


def body_html(slug):
    """A guide's copy with its marks filled in."""
    text = (SRC / f"{slug}.html").read_text(encoding="utf-8")
    text = re.sub(r"\[\[ext:([^|\]]+)\|([^\]]+)\]\]", _ext, text)
    text = text.replace("[[y]]", YES).replace("[[n]]", NO)
    text = re.sub(r"\[\[def:([^\]]+)\]\]", lambda m: escape(pages.DEFINITIONS[m.group(1)]), text)
    if "[[diagram]]" in text:
        svg = (SRC / "inseam-diagram.svg").read_text(encoding="utf-8").strip()
        figure = ('<figure class="guide-figure">' + svg
                  + "<figcaption>Inseam, rise and outseam on a pair of trousers laid flat. Original TallFind drawing.</figcaption></figure>")
        text = text.replace("[[diagram]]", figure)
    if "[[" in text:
        raise ValueError(f"{slug} has an unfilled mark: {text[text.index('[['):][:40]}")
    return text


def word_count(slug):
    """Words a reader sees, for the length each guide was commissioned at."""
    text = re.sub(r"<svg.*?</svg>", " ", body_html(slug), flags=re.S)
    text = re.sub(r"<span class=\"sr-only\">.*?</span>", " ", text)
    return len(re.sub(r"<[^>]+>", " ", text).split())


def _json_ld(graph):
    body = json.dumps({"@context": "https://schema.org", "@graph": graph}, indent=2, ensure_ascii=False)
    return body.replace("</", "<\\/")


def _crumb_ld(crumbs):
    return {"@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": name, "item": SITE + path}
        for i, (name, path) in enumerate(crumbs)]}


def _page(title, desc, path, og_type, ld, main, page):
    t, d, url = escape(title + " | TallFind"), escape(desc), SITE + path
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="referrer" content="strict-origin-when-cross-origin">
    <meta http-equiv="Content-Security-Policy" content="{pages.CSP}">
    <meta name="description" content="{d}">
    <meta name="theme-color" content="#F4F9FA">
    <link rel="canonical" href="{url}">
    <meta property="og:title" content="{t}">
    <meta property="og:description" content="{d}">
    <meta property="og:type" content="{og_type}">
    <meta property="og:url" content="{url}">
    <meta property="og:site_name" content="TallFind">
    <meta property="og:image" content="{SITE}/assets/og-image.jpg">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="{t}">
    <meta name="twitter:description" content="{d}">
    <meta name="twitter:image" content="{SITE}/assets/og-image.jpg">
    <link rel="icon" type="image/svg+xml" href="/favicon.svg">
    <title>{t}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link id="fontStylesheet" href="{cards.FONTS}" rel="stylesheet" media="print">
    <noscript><link href="{cards.FONTS}" rel="stylesheet"></noscript>
    <script src="/assets/bootstrap.js"></script>
    <script async src="https://www.googletagmanager.com/gtag/js?id=G-98C0R7CN01"></script>
    <link rel="stylesheet" href="/assets/styles.css">
    <script type="application/ld+json">
{_json_ld(ld)}
    </script>
</head>
<body data-page="{page}">

<div id="siteHeader"></div>

<main id="content" class="wrap" tabindex="-1">
{main}
</main>

<div id="siteFooter"></div>

<script src="/assets/affiliate.js"></script>
<script src="/assets/shared.js"></script>
</body>
</html>
"""


def _crumbs_html(crumbs):
    items = "".join(f'<li><a href="{path}">{escape(name)}</a></li>' for name, path in crumbs[:-1])
    return (f'<nav class="crumbs" aria-label="Breadcrumb"><ol>{items}'
            f'<li aria-current="page">{escape(crumbs[-1][0])}</li></ol></nav>')


def guide_html(guide):
    path = f"/{GUIDES_DIR}/{guide['slug']}/"
    crumbs = [("Home", "/"), ("Guides", f"/{GUIDES_DIR}/"), (guide["title"], path)]
    others = "".join(
        f'<li><a href="/{GUIDES_DIR}/{g["slug"]}/">{escape(g["title"])}</a><span>{escape(g["summary"])}</span></li>'
        for g in GUIDES if g is not guide)
    ld = [
        {"@type": "Article", "@id": SITE + path + "#article", "headline": guide["title"],
         "description": guide["description"], "url": SITE + path, "mainEntityOfPage": SITE + path,
         "datePublished": PUBLISHED, "dateModified": PUBLISHED, "inLanguage": "en",
         "image": f"{SITE}/assets/og-image.jpg",
         "author": {"@type": "Organization", "name": "TallFind", "url": f"{SITE}/"},
         "publisher": {"@type": "Organization", "name": "TallFind", "url": f"{SITE}/",
                       "logo": {"@type": "ImageObject", "url": f"{SITE}/assets/og-image.jpg"}}},
        _crumb_ld(crumbs),
    ]
    main = f"""    <article class="prose guide">
        {_crumbs_html(crumbs)}
        <h1>{escape(guide["title"])}</h1>
        <p class="guide-meta">{guide["dated"]} {MONTH_LABEL}</p>
{body_html(guide["slug"])}
        <footer class="guide-foot">
            <p>We check retailer size guides, product descriptions and available length options. Brands can change their sizing and stock, so check the individual product before ordering. Links to retailers are plain links: no store pays to be mentioned. <a href="/how-we-review/">How we review stores</a>.</p>
            <h2 id="more-guides">More guides</h2>
            <ul class="guide-more">{others}</ul>
        </footer>
    </article>"""
    return _page(guide["title"], guide["description"], path, "article", ld, main, "guide")


def index_html():
    path = f"/{GUIDES_DIR}/"
    crumbs = [("Home", "/"), ("Guides", path)]
    items = "".join(
        f'<li><a href="{path}{g["slug"]}/"><h2>{escape(g["title"])}</h2><p>{escape(g["summary"])}</p></a></li>'
        for g in GUIDES)
    ld = [
        {"@type": "CollectionPage", "@id": SITE + path + "#webpage", "url": SITE + path, "name": INDEX_TITLE,
         "description": INDEX_DESCRIPTION,
         "mainEntity": {"@type": "ItemList", "numberOfItems": len(GUIDES), "itemListElement": [
             {"@type": "ListItem", "position": i + 1, "name": g["title"], "url": f"{SITE}{path}{g['slug']}/"}
             for i, g in enumerate(GUIDES)]}},
        _crumb_ld(crumbs),
    ]
    main = f"""    <div class="prose guide guide-index">
        {_crumbs_html(crumbs)}
        <h1>{INDEX_TITLE}</h1>
        <p class="lede">Fit advice tied to what retailers actually publish. Each guide links to its sources and says what is our advice.</p>
        <ul class="guide-list">{items}</ul>
    </div>"""
    return _page(INDEX_TITLE, INDEX_DESCRIPTION, path, "website", ld, main, "guides")


def build_sitemap(root=ROOT):
    """Keep every other sitemap entry and replace the guide entries."""
    path = Path(root) / "sitemap.xml"
    text = path.read_text(encoding="utf-8")
    text = re.sub(rf"[ \t]*<url><loc>{re.escape(SITE)}/{GUIDES_DIR}/[^<]*</loc></url>\n", "", text)
    locs = [f"{SITE}/{GUIDES_DIR}/"] + [f"{SITE}/{GUIDES_DIR}/{g['slug']}/" for g in GUIDES]
    entries = "".join(f"  <url><loc>{loc}</loc></url>\n" for loc in locs)
    # Guides sit before the store pages, so rebuilding either set leaves the file in the same order.
    marker = f"  <url><loc>{SITE}/{pages.STORES_DIR}/"
    at = text.index(marker) if marker in text else text.index("</urlset>")
    path.write_text(text[:at] + entries + text[at:], encoding="utf-8")


def build_all(root=ROOT):
    out = Path(root) / GUIDES_DIR
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    (out / "index.html").write_text(index_html(), encoding="utf-8")
    for guide in GUIDES:
        (out / guide["slug"]).mkdir()
        (out / guide["slug"] / "index.html").write_text(guide_html(guide), encoding="utf-8")
    build_sitemap(root)
    return len(GUIDES)


if __name__ == "__main__":
    print(build_all(), "guides")
