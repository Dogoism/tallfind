"""Run after editing stores.json to refresh the static directory pages."""
import json
import re
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August",
          "September", "October", "November", "December"]
INSEAM_MISSING = "Inseam not verified yet"
NOT_VERIFIED = "Not verified yet"


# The helpers below mirror the card template in assets/app.js (storeCardHTML and the
# functions it calls). tests/card.test.js fails if the two ever disagree.

def format_inseam(data):
    if data.get("inseams"):
        return ", ".join(str(n) for n in data["inseams"]) + "″"
    if data.get("inseamMax") is None:
        return ""
    low, high = data.get("inseamMin"), data["inseamMax"]
    if low is not None and low != high:
        return f"{low}–{high}″"
    return f"Up to {high}″"


def region_for(domain, note):
    """No region field exists yet: read only a .uk address or a note that says UK."""
    if re.search(r"\.uk$", (domain or "").strip(), re.I):
        return "UK"
    if re.search(r"\bUK\b", note or ""):
        return "UK"
    return ""


def card_measure(data):
    inseam = format_inseam(data)
    if inseam:
        return ("Inseam", inseam)
    named = ", ".join(data.get("namedLengths") or [])
    if named:
        return ("Lengths", named)
    return (None, INSEAM_MISSING) if "bottoms" in data.get("categories", []) else None


def card_rows(data):
    measure = card_measure(data)
    used = measure[0] if measure else None
    rows = [("Inseam", format_inseam(data)),
            ("Lengths", ", ".join(data.get("namedLengths") or [])),
            ("Waist", data.get("waist")),
            ("Tops", data.get("tops")),
            ("Bottoms", data.get("bottoms")),
            ("Women's sizes", data.get("womensSizes"))]
    rows = [(label, value) for label, value in rows if value and label != used]
    categories = data.get("categories", [])
    sells = ", ".join(name for key, name in (("tops", "Tops"), ("bottoms", "Bottoms")) if key in categories)
    if sells:
        rows.append(("Sells", sells))
    return rows


def verification_label(data):
    """A date only for a verified entry with a recorded source. Never a made-up date."""
    v = data.get("verification") or {}
    m = re.match(r"^(\d{4})-(\d{2})-\d{2}$", v.get("lastVerified") or "")
    if v.get("status") == "verified" and v.get("sourceUrl") and m and 1 <= int(m.group(2)) <= 12:
        return f"Last verified {MONTHS[int(m.group(2)) - 1]} {m.group(1)}"
    return NOT_VERIFIED


def listing(store, key):
    data = store[key]
    url = data.get("collectionUrl") or data.get("url") or store["url"]
    name = escape(store["name"])
    classification = data["classification"]
    badge_class = {"Tall-Only": " badge-tall-only", "Big & Tall": " badge-big-tall"}.get(classification, "")
    star = "★ " if classification == "Tall-Only" else ""
    badges = f'<li class="badge badge-class{badge_class}">{star}{escape(classification)}</li>'
    region = region_for(store.get("domain"), data.get("note"))
    if region:
        badges += f'<li class="badge badge-region"><span class="sr-only">Region: </span>{escape(region)}</li>'

    measure = card_measure(data)
    if not measure:
        measure_html = ""
    elif measure[0] is None:
        measure_html = f'<p class="card-measure card-measure-empty">{escape(measure[1])}</p>'
    else:
        measure_html = (f'<p class="card-measure"><span class="card-measure-label">{escape(measure[0])}</span> '
                        f'<span class="card-measure-value">{escape(measure[1])}</span></p>')

    rows = "".join(f'<div class="sizing-row"><dt>{escape(label)}</dt><dd>{escape(value)}</dd></div>'
                   for label, value in card_rows(data))
    note = f'<p class="card-note">{escape(data["note"])}</p>' if data.get("note") else ""
    return ('<li><div class="card-wrap"><div class="store-card">'
            f'<h2 class="link-title">{name}</h2>'
            f'<ul class="badges">{badges}</ul>'
            f'{measure_html}{note}'
            + (f'<dl class="sizing">{rows}</dl>' if rows else "")
            + f'<p class="card-verified">{escape(verification_label(data))}</p>'
            f'<a class="shop-btn" href="{escape(url)}">Shop {name}</a>'
            f'<a class="card-report" href="/?modal=feedback">Report an issue<span class="sr-only"> with {name}</span></a>'
            '</div></div></li>')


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
main > a, nav a {{color:var(--bronze);text-decoration:underline}}
nav {{display:flex;gap:1.5rem;flex-wrap:wrap}}
h1 {{font:clamp(2rem,5vw,3.5rem)/1.1 var(--serif);margin:2rem 0 1rem}}
.grid {{margin:2rem 0;padding-bottom:0}}
</style>
</head>
<body>
<main>
<nav><a href="/">Tallfind</a><a href="/{other}/">{other.title()}’s Tall</a><a href="/how-we-review/">How we review</a></nav>
<h1>{title}</h1>
<p>Compare {len(rows)} stores. Select a brand to visit its website and check current sizes.</p>
<a href="/?tab={key}">Search and filter these stores by inseam and category</a>
<ul class="grid">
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
