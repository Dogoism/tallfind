"""Build one static page per store at /stores/<slug>/, and refresh sitemap.xml.

Everything on a page comes from data/stores.json. A field with nothing on file is
left out or said to be not verified yet. Run through tools/build_directories.py.
"""
import json
import re
import shutil
from html import escape
from pathlib import Path
from urllib.parse import quote, urlparse

import build_directories as cards
from validate_data import _slug_for, is_suspended, store_slug

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://tallfind.com"
STORES_DIR = "stores"
DIRECTORIES = ("men", "women")
DIR_LABEL = {"men": "Men’s", "women": "Women’s"}
SIMILAR_MAX = 6
UNAVAILABLE_TEXT = ("We could not confirm that this store is open for orders when we last checked, "
                    "so it is out of the directory for now. The details below are what we had on file.")

# What each label means. Wording follows /how-we-review/.
DEFINITIONS = {
    "Tall-Only": "The whole catalog is made for tall people.",
    "Tall Section": "A store for all sizes that has a tall line or sells longer lengths.",
    "Big & Tall": "Ranges designed for larger and taller bodies, not exclusively tall.",
    "Runs Long": "No official tall line, but sells clothes that run long.",
    "Made to Measure": "Clothing made to your measurements.",
}
BADGE_CLASS = {"Tall-Only": " badge-tall-only", "Big & Tall": " badge-big-tall"}

CSP = ("default-src 'self'; script-src 'self' https://www.googletagmanager.com https://www.google-analytics.com; "
       "img-src 'self' data: https://www.google-analytics.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
       "font-src 'self' https://fonts.gstatic.com; connect-src 'self' https://*.google-analytics.com "
       "https://*.analytics.google.com https://formspree.io; form-action https://formspree.io; base-uri 'self'; object-src 'none';")
FONTS = "https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=Inter:wght@400;500;600&display=swap"


def shop_url(store, data):
    return data.get("collectionUrl") or data.get("url") or store["url"]


def shop_label(data):
    """What the Shop button says, so the words match where the link goes.

    Read from the data only: the classification, whether a collection link is on file,
    and whether that link's path names jeans.
    """
    if data["classification"] == "Made to Measure":
        return "Explore made to measure"
    if not data.get("collectionUrl"):
        return "Visit store"
    if data["classification"] == "Big & Tall":
        return "Shop Big & Tall"
    path = urlparse(data["collectionUrl"]).path.lower()
    detailed = data.get("categoriesDetailed") or []
    if detailed == ["jeans"] or ("jeans" in path and "pants" not in path):
        return "Shop tall jeans"
    if "jeans" in path and "pants" in path:
        return "Shop tall jeans and pants"
    return "Shop tall collection"


def _shared(a, b, field):
    return len(set(a.get(field) or []) & set(b.get(field) or []))


def similar_stores(stores, store, key):
    """Up to six other stores in the same directory, in a fixed order.

    Same classification first, then the most detailed categories in common (counted only
    when both stores have a detailed list), then tops and bottoms in common, then by name.
    Nothing here can be paid for, and no field outside the data is read.
    """
    data = store[key]
    others = [s for s in stores if s.get(key) and s is not store and not is_suspended(s[key])]

    def rank(other):
        d = other[key]
        return (
            0 if d["classification"] == data["classification"] else 1,
            -_shared(data, d, "categoriesDetailed"),
            -_shared(data, d, "categories"),
            other["name"].lower(),
            store_slug(other),
        )

    return sorted(others, key=rank)[:SIMILAR_MAX]


def badges_html(data):
    classification = data["classification"]
    star = "★ " if classification == "Tall-Only" else ""
    html = f'<li class="badge badge-class{BADGE_CLASS.get(classification, "")}">{star}{escape(classification)}</li>'
    region = cards.region_of(data)
    if region:
        html += (f'<li class="badge badge-region"><span class="sr-only">Region: </span>'
                 f'{escape(cards.REGION_BADGE.get(region, region))}</li>')
    return f'<ul class="badges">{html}</ul>'


def measure_html(data):
    measure = cards.card_measure(data)
    if not measure:
        return ""
    if measure[0] is None:
        return f'<p class="card-measure card-measure-empty">{escape(measure[1])}</p>'
    return (f'<p class="card-measure"><span class="card-measure-label">{escape(measure[0])}</span> '
            f'<span class="card-measure-value">{escape(measure[1])}</span></p>')


def outbound(url, text, extra=""):
    """A plain link that leaves Tallfind. Never sponsored."""
    return (f'<a href="{escape(url)}"{extra} target="_blank" rel="noopener noreferrer">{text}'
            '<span class="sr-only"> (opens in new tab)</span></a>')


def entry_html(stores, store, key):
    data = store[key]
    name = escape(store["name"])
    classification = data["classification"]
    rows = "".join(f'<div class="sizing-row"><dt>{escape(label)}</dt><dd>{escape(value)}</dd></div>'
                   for label, value in cards.card_rows(data))
    note = f'<p class="card-note">{escape(data["note"])}</p>' if data.get("note") else ""

    verified = escape(cards.verification_label(data))
    source = (data.get("verification") or {}).get("sourceUrl")
    if source:
        host = escape(urlparse(source).hostname or "source")
        verified += ". " + outbound(source, f"Source: {host}")

    # The same data attributes the directory uses, so assets/shared.js applies the one
    # outbound rule: rel="sponsored" only if an affiliate link is ever actually used.
    url = shop_url(store, data)
    label = shop_label(data)
    shop = (f'<a class="shop-btn" href="{escape(url)}" data-store="{quote(store["name"], safe="")}" '
            f'data-store-slug="{escape(_slug_for(store["name"]))}" data-store-name="{name}" data-store-url="{escape(url)}" '
            f'data-affiliate-network="none" target="_blank" rel="noopener noreferrer">{escape(label)}'
            f'<span class="sr-only"> at {name}</span> <span class="arrow" aria-hidden="true">↗</span>'
            '<span class="sr-only"> (opens in new tab)</span></a>')

    more = [link for link in data.get("secondaryLinks") or [] if link.get("label") and link.get("url")]
    links = ""
    # A suspended entry keeps its details on file but offers nothing to click through to.
    unavailable = ""
    if is_suspended(data):
        shop, more = "", []
        unavailable = f'<p class="store-unavailable"><strong>Temporarily unavailable.</strong> {UNAVAILABLE_TEXT}</p>'
    if more:
        items = "".join(f'<li>{outbound(link["url"], escape(link["label"]))}</li>' for link in more)
        links = f'<ul class="card-links" aria-label="More at {name}">{items}</ul>'

    similar = similar_stores(stores, store, key)
    similar_html = ""
    if similar:
        items = "".join(
            f'<li><a href="/{STORES_DIR}/{store_slug(other)}/">{escape(other["name"])}</a>'
            f'<span class="store-similar-kind">{escape(other[key]["classification"])}</span></li>'
            for other in similar)
        similar_html = (f'<h3 class="store-sub" id="similar-{key}">Similar {DIR_LABEL[key].lower()} stores</h3>'
                        f'<ul class="store-similar" aria-labelledby="similar-{key}">{items}</ul>')

    heading = f"{DIR_LABEL[key]} listing"
    return (f'<section class="store-entry" id="{key}" aria-labelledby="{key}-title">'
            f'<h2 class="store-entry-title" id="{key}-title">{heading}</h2>'
            f'{unavailable}{badges_html(data)}'
            f'<p class="store-def"><strong>{escape(classification)}.</strong> {escape(DEFINITIONS[classification])}</p>'
            f'{measure_html(data)}{note}'
            + (f'<dl class="sizing">{rows}</dl>' if rows else "")
            + f'<p class="card-verified">{verified}</p>'
            f'{shop}{links}'
            f'<p class="store-browse"><a href="/{key}/">All {DIR_LABEL[key].lower()} tall stores</a></p>'
            f'{similar_html}'
            '</section>')


def all_suspended(store):
    """True when the store has no active entry, so it appears in no directory."""
    return all(is_suspended(store[k]) for k in DIRECTORIES if store.get(k))


def listed_as(store, keys):
    """One plain sentence on how the store is listed."""
    kinds = [store[k]["classification"] for k in keys]
    if all_suspended(store):
        parts = [f"{kind} for {'men' if k == 'men' else 'women'}" for k, kind in zip(keys, kinds)]
        return f"{store['name']} is temporarily unavailable. It was listed on Tallfind as {' and '.join(parts)}."
    if len(keys) == 2 and kinds[0] == kinds[1]:
        return f"{store['name']} is listed on Tallfind as {kinds[0]} for men and women."
    parts = [f"{kind} for {'men' if k == 'men' else 'women'}" for k, kind in zip(keys, kinds)]
    return f"{store['name']} is listed on Tallfind as {' and '.join(parts)}."


def description(store, keys):
    """The meta description, built only from what is on file."""
    parts = [listed_as(store, keys)]
    for key in keys:
        data = store[key]
        facts = []
        measure = cards.card_measure(data)
        if measure and measure[0]:
            facts.append(f"{measure[0].lower()} {measure[1]}")
        sells = cards.sells_label(data)
        if sells:
            facts.append(f"sells {sells.lower()}")
        if facts:
            parts.append(f"{DIR_LABEL[key]}: {', '.join(facts)}.")
    return " ".join(parts)


def json_ld(store, keys, url, title, desc, crumbs):
    graph = [
        {
            "@type": "BreadcrumbList",
            "itemListElement": [
                {"@type": "ListItem", "position": i + 1, "name": name, "item": SITE + path}
                for i, (name, path) in enumerate(crumbs)
            ],
        },
        {
            "@type": "WebPage",
            "@id": url,
            "url": url,
            "name": title,
            "description": desc,
            "inLanguage": "en",
            "isPartOf": {"@type": "WebSite", "name": "Tallfind", "url": SITE + "/"},
            "about": {"@type": "Organization", "name": store["name"], "url": store["url"]},
        },
    ]
    text = json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False, indent=2)
    return text.replace("</", "<\\/")


def page_html(stores, store):
    keys = [k for k in DIRECTORIES if store.get(k)]
    both = len(keys) == 2
    slug = store_slug(store)
    name = escape(store["name"])
    url = f"{SITE}/{STORES_DIR}/{slug}/"
    title = f"{store['name']}: tall sizes, inseams and details | Tallfind"
    desc = description(store, keys)

    crumbs = [("Home", "/")]
    if not both:
        crumbs.append((f"{DIR_LABEL[keys[0]]} Tall", f"/{keys[0]}/"))
    crumbs.append((store["name"], f"/{STORES_DIR}/{slug}/"))
    crumb_items = "".join(
        f'<li><a href="{path}">{escape(label)}</a></li>' for label, path in crumbs[:-1]
    ) + f'<li aria-current="page">{name}</li>'

    jump = ""
    if both:
        jump = ('<nav class="store-jump" aria-label="On this page"><ul>'
                + "".join(f'<li><a class="pill" href="#{k}">{DIR_LABEL[k]}</a></li>' for k in keys)
                + '</ul></nav>')

    entries = "".join(entry_html(stores, store, k) for k in keys)
    report = f'/?modal=feedback&amp;report={quote(store["name"], safe="")}'
    t, d = escape(title), escape(desc)
    # A page for a store nobody can order from is kept for visitors but not offered to search engines.
    robots = '\n    <meta name="robots" content="noindex">' if all_suspended(store) else ""
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="referrer" content="strict-origin-when-cross-origin">
    <meta http-equiv="Content-Security-Policy" content="{CSP}">
    <meta name="description" content="{d}">{robots}
    <meta name="theme-color" content="#F7F8FA">
    <link rel="canonical" href="{url}">
    <meta property="og:title" content="{t}">
    <meta property="og:description" content="{d}">
    <meta property="og:type" content="website">
    <meta property="og:url" content="{url}">
    <meta property="og:site_name" content="Tallfind">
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
    <link id="fontStylesheet" href="{FONTS}" rel="stylesheet" media="print">
    <noscript><link href="{FONTS}" rel="stylesheet"></noscript>
    <script src="/assets/bootstrap.js"></script>
    <script async src="https://www.googletagmanager.com/gtag/js?id=G-98C0R7CN01"></script>
    <link rel="stylesheet" href="/assets/styles.css">
    <script type="application/ld+json">
{json_ld(store, keys, url, title, desc, crumbs)}
    </script>
</head>
<body data-page="store">

<div id="siteHeader"></div>

<main id="content" class="wrap" tabindex="-1">
    <article class="store-page">
        <nav class="crumbs" aria-label="Breadcrumb"><ol>{crumb_items}</ol></nav>
        <h1 class="store-name">{name}</h1>
        <p class="store-lede">{escape(listed_as(store, keys))}</p>{jump}
        {entries}
        <footer class="store-foot">
            <p>We record what each store publishes and say when something is not verified. Sizes change, so check the store before you order.</p>
            <ul class="store-foot-links">
                <li><a href="/how-we-review/">How we review stores</a></li>
                <li><a href="{report}">Report an issue<span class="sr-only"> with {name}</span></a></li>
            </ul>
        </footer>
    </article>
</main>

<div id="siteFooter"></div>

<script src="/assets/affiliate.js"></script>
<script src="/assets/shared.js"></script>
</body>
</html>
"""


def build_pages(stores, root=ROOT):
    """Write every store page. The folder is rebuilt, so a removed store leaves no page behind."""
    out = Path(root) / STORES_DIR
    if out.exists():
        shutil.rmtree(out)
    for store in stores:
        folder = out / store_slug(store)
        folder.mkdir(parents=True)
        (folder / "index.html").write_text(page_html(stores, store), encoding="utf-8")
    return len(stores)


def build_sitemap(stores, root=ROOT):
    """Keep every hand-written sitemap entry and replace the store entries."""
    path = Path(root) / "sitemap.xml"
    text = path.read_text(encoding="utf-8")
    text = re.sub(rf"[ \t]*<url><loc>{re.escape(SITE)}/{STORES_DIR}/[^<]*</loc></url>\n", "", text)
    entries = "".join(f"  <url><loc>{SITE}/{STORES_DIR}/{slug}/</loc></url>\n"
                      for slug in sorted(store_slug(s) for s in stores if not all_suspended(s)))
    assert text.count("</urlset>") == 1
    path.write_text(text.replace("</urlset>", entries + "</urlset>"), encoding="utf-8")


def build_all(stores, root=ROOT):
    count = build_pages(stores, root)
    build_sitemap(stores, root)
    return count


if __name__ == "__main__":
    records = json.loads((ROOT / "data/stores.json").read_text(encoding="utf-8"))
    print(f"Built {build_all(records)} store pages.")
