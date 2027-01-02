"""Build /resources/ and /partnerships/.

Both pages quote the directory's own numbers, so they are generated from data/stores.json with the
same counting rules as the homepage: suspended entries are left out of every count.
"""
import json
from html import escape
from pathlib import Path

import build_guides as guides
import build_home as home
import build_store_pages as pages

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://tallfind.com"

# External sites listed on Resources. Each was opened and loaded on the date given. A listing is a
# pointer, not an endorsement, and nothing is paid for.
EXTERNAL = [
    {"name": "Tall Tour", "url": "https://talltour.com/", "checked": "2027-01-02",
     "about": "An independent project that runs events and a membership for tall people."},
]
CHECKED_LABEL = "January 2027"

RESOURCES = {
    "slug": "resources", "title": "Tall Resources",
    "description": "TallFind guides, how stores are reviewed, how to report a problem or submit a store, "
                   "and other tall sites we have checked.",
}
PARTNERSHIPS = {
    "slug": "partnerships", "title": "Partnerships",
    "description": "Who TallFind serves, how stores are listed and classified, what cannot be bought, "
                   "and how brands can send corrections, submissions and partnership inquiries.",
}


def class_counts(stores):
    """Active entries of each store type, per directory, in the order the directory lists them."""
    rows = []
    for name in pages.DEFINITIONS:
        counts = {key: sum(1 for s in stores if home.is_listed(s, key) and s[key].get("classification") == name)
                  for key in home.DIRECTORIES}
        rows.append((name, counts["men"], counts["women"]))
    return rows


def _ext(item):
    return (f'<li><a href="{escape(item["url"])}" target="_blank" rel="noopener noreferrer">{escape(item["name"])}'
            f'<span class="sr-only"> (opens in new tab)</span></a>. {escape(item["about"])}</li>')


def resources_main():
    guide_items = "".join(
        f'<li><a href="/guides/{g["slug"]}/">{escape(g["title"])}</a><span>{escape(g["summary"])}</span></li>'
        for g in guides.GUIDES)
    crumbs = [("Home", "/"), (RESOURCES["title"], "/resources/")]
    return f"""    <article class="prose guide info-page">
        {guides._crumbs_html(crumbs)}
        <h1>Tall Resources</h1>
        <p class="lede">Guides, how the directory works, and where to send a correction or a store we have missed.</p>

        <h2 id="guides">Guides</h2>
        <ul class="guide-more">{guide_items}</ul>
        <p><a href="/guides/">All guides</a></p>

        <h2 id="how-we-review">How we review stores</h2>
        <p>What a store needs to be listed, what we record about it, and what we do not know. <a href="/how-we-review/">Read how we review stores</a>.</p>

        <h2 id="report">Report an issue</h2>
        <p>If a size, link or store type is wrong, or a store has closed, <a href="/?modal=feedback">send feedback</a>. Every store page also has a Report an issue link that names the store for you.</p>

        <h2 id="submit">Submit a store</h2>
        <p>If a store that sells tall sizes is missing, <a href="/?modal=submit">submit it</a>. We check it against the listing criteria before it appears. Brands can submit their own store, and it is free.</p>

        <h2 id="elsewhere">Other tall sites</h2>
        <p>Sites outside TallFind that we opened and found working in {CHECKED_LABEL}. We are not affiliated with them and are not paid to list them.</p>
        <ul>{"".join(_ext(i) for i in EXTERNAL)}</ul>
        <p>Know another tall site worth listing? <a href="/?modal=feedback">Tell us</a> and we will check it.</p>

        <h2 id="brands">For brands</h2>
        <p>See <a href="/partnerships/">Partnerships</a> for how listings work and what cannot be bought.</p>
    </article>"""


def partnerships_main(stores):
    stats = home.home_stats(stores)
    rows = "".join(
        f'<tr><th scope="row">{escape(name)}</th><td>{escape(pages.DEFINITIONS[name])}</td><td>{men}</td><td>{women}</td></tr>'
        for name, men, women in class_counts(stores))
    crumbs = [("Home", "/"), (PARTNERSHIPS["title"], "/partnerships/")]
    return f"""    <article class="prose guide info-page">
        {guides._crumbs_html(crumbs)}
        <h1>Partnerships</h1>
        <p class="lede">TallFind is an independent directory of stores that sell clothing for tall people. This page is for brands and retailers.</p>

        <h2 id="who">Who TallFind serves</h2>
        <p>Tall men and women who struggle to find clothes that are long enough: longer inseams, sleeves, bodies and rises. Visitors browse by category or store type, filter by inseam, and leave for the store's own site. Browsing is open and needs no account.</p>

        <h2 id="numbers">The directory in numbers</h2>
        <p>TallFind lists <strong>{stats["stores"]} stores</strong>: {stats["men"]} men's listings and {stats["women"]} women's listings. A store that sells to both has one listing in each directory. These figures are counted from the live store data each time the site is built.</p>
        <div class="table-scroll" role="region" aria-label="Listings by store type" tabindex="0">
        <table>
        <caption>Listings by store type</caption>
        <thead><tr><th scope="col">Store type</th><th scope="col">What it means</th><th scope="col">Men's</th><th scope="col">Women's</th></tr></thead>
        <tbody>{rows}</tbody>
        </table>
        </div>
        <p>Every listing carries exactly one of these types. Big &amp; Tall stores are labeled Big &amp; Tall and are never shown as Tall-Only.</p>

        <h2 id="criteria">Listing criteria</h2>
        <p>A store should offer at least one of these:</p>
        <ul>
            <li>A tall product line, or a catalog made entirely for tall people</li>
            <li>Tops in tall sizes or longer cuts</li>
            <li>Bottoms with inseams of 34″ or more</li>
            <li>Made-to-measure clothing</li>
        </ul>
        <p>A few stores have no official tall line but sell clothes that run long, and are labeled Runs Long. The full method is on <a href="/how-we-review/">How we review stores</a>. Each listing shows whether its sizes have been verified, and many have not been yet.</p>

        <h2 id="not-for-sale">No sponsored ranking</h2>
        <p>Brands can't pay for a listing, a higher position or a better description. There are no sponsored listings. Listings are free, and the order of the directory is set by store type and the sort the visitor chooses.</p>

        <h2 id="disclosure">Affiliate disclosure</h2>
        <p>TallFind has no active affiliate links as of December 2026. We don't earn a commission when you buy from a listed store.</p>
        <p>We may add affiliate links later. If we do, we'll update <a href="/how-we-review/#disclosure">our disclosure</a>. An affiliate link would not change a store's position, type or description.</p>

        <h2 id="corrections">Corrections</h2>
        <p>If your store's sizes, links, shipping regions or returns summary are wrong or out of date, <a href="/?modal=feedback">send a correction</a> and include a page on your own site that shows the right information. We correct listings from what a retailer publishes.</p>

        <h2 id="submissions">Submissions</h2>
        <p>If your store meets the criteria and is not listed, <a href="/?modal=submit">submit it</a>. We check it before it appears and choose the store type ourselves.</p>

        <h2 id="inquiries">Partnership inquiries</h2>
        <p>For anything else, such as supplying accurate size data for your range or discussing a future affiliate arrangement, <a href="/?modal=feedback">write to us through the feedback form</a> and say it is a partnership inquiry. Leave an email address so we can reply. Any arrangement has to fit the rules on this page.</p>
    </article>"""


def _ld(info, path):
    crumbs = [("Home", "/"), (info["title"], path)]
    return [{"@type": "WebPage", "@id": SITE + path + "#webpage", "url": SITE + path, "name": info["title"],
             "description": info["description"], "inLanguage": "en",
             "isPartOf": {"@type": "WebSite", "name": "TallFind", "url": f"{SITE}/"}},
            guides._crumb_ld(crumbs)]


def resources_html():
    return guides._page(RESOURCES["title"], RESOURCES["description"], "/resources/", "website",
                        _ld(RESOURCES, "/resources/"), resources_main(), "resources")


def partnerships_html(stores):
    return guides._page(PARTNERSHIPS["title"], PARTNERSHIPS["description"], "/partnerships/", "website",
                        _ld(PARTNERSHIPS, "/partnerships/"), partnerships_main(stores), "partnerships")


def build_sitemap(root=ROOT):
    """Add /partnerships/ once, just before the guide entries. /resources/ is already listed by hand."""
    path = Path(root) / "sitemap.xml"
    text = path.read_text(encoding="utf-8")
    loc = f"{SITE}/partnerships/"
    if f"<loc>{loc}</loc>" in text:
        return
    entry = f"  <url><loc>{loc}</loc></url>\n"
    marker = f"  <url><loc>{SITE}/{guides.GUIDES_DIR}/</loc></url>\n"
    at = text.index(marker) if marker in text else text.index("</urlset>")
    path.write_text(text[:at] + entry + text[at:], encoding="utf-8")


def build_all(stores=None, root=ROOT):
    if stores is None:
        stores = json.loads((ROOT / "data/stores.json").read_text(encoding="utf-8"))
    for slug, html in (("resources", resources_html()), ("partnerships", partnerships_html(stores))):
        out = Path(root) / slug
        out.mkdir(parents=True, exist_ok=True)
        (out / "index.html").write_text(html, encoding="utf-8")
    build_sitemap(root)


if __name__ == "__main__":
    build_all()
    print("resources and partnerships built")
