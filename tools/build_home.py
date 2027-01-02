"""Write the homepage's counts into index.html.

The homepage itself is drawn by assets/app.js. This fills the parts a crawler or a browser
without scripts reads first: the descriptions, the structured data and the no-script text.
Every number comes from home_stats(), which counts active entries only, as app.js does.
"""
import json
import re
from html import escape
from pathlib import Path

from validate_data import is_suspended

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://tallfind.com"
DIRECTORIES = ("men", "women")
HEADLINE = "Find clothes that fit your height."


def is_listed(store, key):
    """True when a store has an entry in this directory and it is not suspended."""
    return bool(store.get(key)) and not is_suspended(store[key])


def home_stats(stores):
    """Stores with at least one active entry, and active entries per directory."""
    stats = {key: sum(1 for s in stores if is_listed(s, key)) for key in DIRECTORIES}
    stats["stores"] = sum(1 for s in stores if any(is_listed(s, key) for key in DIRECTORIES))
    return stats


def home_description(stats):
    """The same sentence as homeDescription() in assets/app.js."""
    return (f"Discover {stats['stores']} stores for tall men and women, from specialist brands to dedicated "
            "tall ranges, Big & Tall, longer lengths and made to measure.")


def json_ld(stats):
    desc = home_description(stats)
    graph = [
        {"@type": "Organization", "@id": f"{SITE}/#organization", "name": "Tallfind", "url": f"{SITE}/",
         "logo": f"{SITE}/assets/og-image.jpg", "description": desc, "sameAs": []},
        {"@type": "WebSite", "@id": f"{SITE}/#website", "name": "Tallfind", "url": f"{SITE}/",
         "description": desc, "publisher": {"@id": f"{SITE}/#organization"}},
        {"@type": "CollectionPage", "@id": f"{SITE}/#webpage", "url": f"{SITE}/", "name": HEADLINE,
         "description": desc, "isPartOf": {"@id": f"{SITE}/#website"},
         "mainEntity": {"@type": "ItemList", "numberOfItems": len(DIRECTORIES), "itemListElement": [
             {"@type": "ListItem", "position": i + 1, "url": f"{SITE}/{key}/",
              "name": f"{'Men' if key == 'men' else 'Women'}’s tall clothing stores",
              "description": f"{stats[key]} stores"}
             for i, key in enumerate(DIRECTORIES)]}},
    ]
    body = json.dumps({"@context": "https://schema.org", "@graph": graph}, indent=4, ensure_ascii=False)
    return '    <script type="application/ld+json">\n' + body.replace("</", "<\\/") + "\n    </script>"


def regions(stats):
    """The generated parts of index.html, by marker name."""
    d = escape(home_description(stats))
    return {
        "description": f'    <meta name="description" id="metaDesc" content="{d}">',
        "og": f'    <meta property="og:description" id="ogDesc" content="{d}">',
        "twitter": f'    <meta name="twitter:description" content="{d}">',
        "jsonld": json_ld(stats),
        "noscript": (
            "        <noscript>\n"
            '            <div class="wrap hp-noscript">\n'
            f"                <h1>{HEADLINE}</h1>\n"
            f"                <p>{d}</p>\n"
            "                <ul>\n"
            f'                    <li><a href="/men/">Men’s tall stores ({stats["men"]})</a></li>\n'
            f'                    <li><a href="/women/">Women’s tall stores ({stats["women"]})</a></li>\n'
            '                    <li><a href="/how-we-review/">How we classify stores</a></li>\n'
            "                </ul>\n"
            "                <p>Filters, search and saved stores need JavaScript.</p>\n"
            "            </div>\n"
            "        </noscript>"),
    }


def render(html, stores):
    """index.html with each marked region replaced. A missing marker is an error, not a silent skip."""
    for name, body in regions(home_stats(stores)).items():
        pattern = re.compile(rf"([ \t]*<!-- home:{name} -->\n).*?([ \t]*<!-- /home:{name} -->)", re.S)
        if len(pattern.findall(html)) != 1:
            raise ValueError(f"index.html needs exactly one home:{name} region")
        html = pattern.sub(lambda m, body=body: m.group(1) + body + "\n" + m.group(2), html)
    return html


def build(stores, root=ROOT):
    path = Path(root) / "index.html"
    path.write_text(render(path.read_text(encoding="utf-8"), stores), encoding="utf-8")
    return home_stats(stores)


if __name__ == "__main__":
    print(build(json.loads((ROOT / "data/stores.json").read_text(encoding="utf-8"))))
