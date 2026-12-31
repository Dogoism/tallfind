"""Run after editing stores.json to refresh the static directory pages."""
import json
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def listing(store, key):
    data = store[key]
    url = data.get("collectionUrl") or data.get("url") or store["url"]
    details = [data["classification"]]
    if data.get("inseamMax"):
        details.append(f'Inseams up to {data["inseamMax"]}″')
    for field, label in [("tops", "Tops"), ("bottoms", "Bottoms"),
                         ("waist", "Waist"), ("womensSizes", "Sizes")]:
        if data.get(field):
            details.append(f"{label} {data[field]}")
    return (f'<li><h2><a href="{escape(url)}">{escape(store["name"])}</a></h2>'
            f'<p>{escape(" · ".join(details))}</p></li>')


def build(stores, key, other):
    title = f"{key.title()}’s Tall Clothing Directory"
    rows = [listing(store, key) for store in stores if store.get(key)]
    cards = "\n".join(rows)
    folder = ROOT / key
    folder.mkdir(exist_ok=True)
    (folder / "index.html").write_text(f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} | Tallfind</title>
<meta name="description" content="Compare {len(rows)} stores selling {key}’s tall clothing. Find tall-only brands, tall sections and available inseam lengths.">
<link rel="canonical" href="https://tallfind.com/{key}/">
<link rel="stylesheet" href="/assets/styles.css">
<style>
main {{max-width:70rem;margin:auto;padding:2rem 5%;line-height:1.6}}
a {{color:var(--bronze);text-decoration:underline}}
nav {{display:flex;gap:1.5rem;flex-wrap:wrap}}
h1 {{font:clamp(2rem,5vw,3.5rem)/1.1 var(--serif);margin:2rem 0 1rem}}
ul {{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,18rem),1fr));gap:1rem;list-style:none;margin:2rem 0}}
li {{background:var(--surface);border:1px solid var(--border);border-radius:var(--card-r);padding:1.25rem}}
h2 {{font-size:1.2rem}}
</style>
</head>
<body>
<main>
<nav><a href="/">Tallfind</a><a href="/{other}/">{other.title()}’s Tall</a><a href="/how-we-review/">How we review</a></nav>
<h1>{title}</h1>
<p>Compare {len(rows)} stores. Select a brand to visit its website and check current sizes.</p>
<a href="/?tab={key}">Search and filter these stores by inseam and category</a>
<ul>
{cards}
</ul>
</main>
</body>
</html>
""", encoding="utf-8")


if __name__ == "__main__":
    records = json.loads((ROOT / "data/stores.json").read_text(encoding="utf-8"))
    build(records, "men", "women")
    build(records, "women", "men")
