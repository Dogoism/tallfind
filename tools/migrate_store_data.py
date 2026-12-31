#!/usr/bin/env python3
"""One-off migration: data-backup/men.json + women.json -> data/stores.json.

Every new value is parsed from the existing data. Nothing is looked up or
guessed: a value that cannot be parsed is left empty and listed for review.
It was run once, for the change recorded in DATA-AUDIT.md. data/stores.json is
now the source of truth and is edited by hand; running this again would
overwrite later edits, so it refuses unless --force is given.

    python tools/migrate_store_data.py --force [audit-output.json]
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "data-backup"
OUT = ROOT / "data" / "stores.json"

EMPTY = re.compile(r"^(N/A|None|Not listed|Not specified|Varies|Shorts only|Made to measure|Tall range|Tends to run long)\b", re.I)
LETTER = re.compile(r"\b(XXS|XS|S|M|L|XL|XXL|\dXL|\dXLT|LT|MT|XLT)\b")


def blank(v):
    return v is None or not str(v).strip() or bool(EMPTY.match(str(v).strip()))


def inches(text):
    """Typography only: 28"–40" -> 28–40″ ; 36" -> 36″."""
    text = re.sub(r'(\d+)"\s*–\s*(\d+)"', r"\1–\2″", text)
    return text.replace('"', "″")


def tidy_sizes(text):
    """'Tall - M–2XL, B&T - 2XL–4XL' -> 'Tall M–2XL, B&T 2XL–4XL'."""
    return re.sub(r"\s+-\s+", " ", text.strip())


# Classification changes that the store's own existing note makes clear.
RECLASSIFY = {
    ("men", "Baseballism"): ("Runs Long", 'note says "no official tall label" and that shirts run longer'),
    ("men", "J.Hilburn"): ("Made to Measure", 'sizes and note say "made to measure"'),
    ("women", "Hollister"): ("Runs Long", 'note says "No specific Tall sizing - clothes run longer overall"'),
    ("women", "eShakti"): ("Made to Measure", 'note says "made to your exact height and measurements"'),
}
# Classification kept, but the existing data shows no tall label to support it.
FLAG_CLASS = {
    ("men", "Huckberry"), ("men", "Ariat"), ("men", "Todd Shelton"), ("men", "Wrangler"),
    ("women", "Buckle"), ("women", "Good American"), ("women", "NYDJ"), ("women", "Marine Layer"),
}

# Men's notes rewritten only to remove stale date wording (Phase 1a).
NOTE_REWRITE = {
    ("men", "Adidas"): "Limited tall selection",
}

# Women's bottomSizes, parsed by hand into structured fields. Keys absent here
# fall through to the generic rules in parse_women().
WOMEN_BOTTOMS = {
    "Abercrombie & Fitch": {"namedLengths": ["Long", "Extra Long"], "waist": "23–37″"},
    "Amalli Talli": {"womensSizes": "27–36 (brand-specific)", "inseamMax": 38},
    "American Eagle": {"womensSizes": "Long 000–20, S–XL / X-Long 0–14", "namedLengths": ["Long", "X-Long"]},
    "American Tall": {"womensSizes": "XS–2XL (sizes 2–36)"},
    "Gap": {"womensSizes": "00–20", "namedLengths": ["Long"]},
    "Levi's": {"inseamMax": 38, "waist": "23–34″"},
    "New York & Company": {"bottoms": "XS–2XL", "womensSizes": "0–20"},
    "Pretty Little Thing": {"womensSizes": "Tall 00–14"},
    "REI": {"bottoms": "XL–3XL", "womensSizes": "0–20 W"},
    "Miss G & Me": {"inseamMin": 34, "inseamMax": 37},
    "Tallora Denim": {"inseamMin": 34, "inseamMax": 38},
    "YEMZI": {"inseamMax": 38, "womensSizes": "0–20"},
    "Yours Clothing": {"womensSizes": "14–40"},
    "eShakti": {"womensSizes": "Custom sizing 0–36"},
    "Ariat": {"namedLengths": ["Long", "X-Long"]},
    "Ashley Stewart": {"womensSizes": "10–34/36", "inseamMax": 36},
    "Buckle": {"inseams": [35, 37], "inseamMin": 35, "inseamMax": 37},
    "Good American": {"inseamMin": 32, "inseamMax": 37},
    "JCPenney": {"womensSizes": "Tall, up to 20T"},
    "Long Legs London": {"inseams": [34, 36, 38], "inseamMin": 34, "inseamMax": 38},
    "Lululemon": {"inseamMax": 34},
    "Madewell": {"inseamMin": 32, "inseamMax": 35},
    "NYDJ": {"inseamMax": 36, "womensSizes": "00–18"},
    "Tall Size": {"inseamMin": 32, "inseamMax": 40},
    "Torrid": {"womensSizes": "10–30", "namedLengths": ["Tall", "Extra Tall"]},
    # Descriptive text with no value to record; the note already says it.
    "Chelbe Fashions": {},
    "Leggzz": {},
}
WOMEN_TOPS = {
    "Yours Clothing": "14–40",
}
# Men's values that are descriptions, not size ranges.
MEN_TOPS_DROP = {"Baseballism"}          # "Longer-cut tees" (the note carries it)
MEN_WAIST_DROP = {"Puma"}                # "Waist sizes only"
MEN_NAMED = {
    "Girav": ["Long", "X-Long", "XX-Long"],
    "Asket": ["Long"],
}


def section(classification, s):
    return {
        "classification": classification,
        "categories": [c for c, on in (("tops", s["hasTops"]), ("bottoms", s["hasBottoms"])) if on],
        "inseamMin": None,
        "inseamMax": None,
        "inseams": [],
        "waist": None,
        "tops": None,
        "bottoms": None,
        "womensSizes": None,
        "namedLengths": [],
        "note": s["notes"],
        "collectionUrl": None,
        "verification": {"status": "unverified", "sourceUrl": None, "lastVerified": None},
    }


def classify(directory, s, changes):
    key = (directory, s["name"])
    old = "Tall-Only" if s["tallSpecific"] else "Tall Section"
    if key in RECLASSIFY:
        new, why = RECLASSIFY[key]
        changes.append(("classification", old, new, "parsed from existing data: " + why))
        return new
    if key in FLAG_CLASS:
        changes.append(("review", "", "", "classification kept as %s; existing data shows no tall label" % old))
    return old


def parse_men(s, changes):
    name = s["name"]
    sec = section(classify("men", s, changes), s)
    if ("men", name) in NOTE_REWRITE:
        changes.append(("note", s["notes"], NOTE_REWRITE[("men", name)], "stale date wording removed; meaning kept"))
        changes.append(("review", "", "", "note was dated Sept 2024; current tall range needs checking"))
        sec["note"] = NOTE_REWRITE[("men", name)]

    # Inseam
    d = s["inseamD"] or ""
    if not s["hasBottoms"]:
        if s["inseam"] is not None:
            changes.append(("inseam", '%s (shown as "%s inseam")' % (s["inseam"], d), "removed", "tops-only store cannot have an inseam"))
    elif name in MEN_NAMED and not re.search(r"\d", d):
        sec["namedLengths"] = MEN_NAMED[name]
        if d and not blank(d):
            changes.append(("inseam text", d, "namedLengths " + ", ".join(MEN_NAMED[name]), "parsed from existing data"))
    else:
        rng = re.search(r'(\d+)"\s*–\s*(\d+)"', d)
        if rng:
            sec["inseamMin"], sec["inseamMax"] = int(rng.group(1)), int(rng.group(2))
            changes.append(("inseam text", d, "inseamMin %s, inseamMax %s" % (rng.group(1), rng.group(2)), "parsed from existing data"))
        elif s["inseam"] is not None:
            sec["inseamMax"] = s["inseam"]
            if d != '%s"' % s["inseam"]:
                changes.append(("inseam text", d, "inseamMax %s" % s["inseam"], "parsed from existing data"))
        elif d and not blank(d):
            changes.append(("review", d, "", "inseam text not parsed"))
    if name in MEN_NAMED and not sec["namedLengths"]:
        sec["namedLengths"] = MEN_NAMED[name]

    # Tops
    t = s["topSizes"]
    if name in MEN_TOPS_DROP:
        changes.append(("tops", t, "empty", "description, not a size range; the note already says it"))
    elif not blank(t) and s["hasTops"]:
        sec["tops"] = tidy_sizes(t)
    elif t and not blank(t):
        changes.append(("review", t, "", "tops text not used"))

    # Waist / letter-size bottoms
    w = s["waist"]
    if name in MEN_WAIST_DROP:
        changes.append(("waist", w, "empty", "description, not a size range"))
    elif not blank(w):
        w2 = inches(tidy_sizes(w))
        m = re.match(r"^(.*?\d″\+?)\s*\(([^)]*)\)$", w2)
        if name == "Asket":
            sec["waist"] = "28–38″"
        elif m and LETTER.search(m.group(2)) and "limited" not in m.group(2):
            sec["waist"], sec["bottoms"] = m.group(1), m.group(2)
        elif LETTER.search(w2) and not re.search(r"\d″", w2):
            sec["bottoms"] = w2
        else:
            sec["waist"] = w2
        shown = "; ".join("%s %s" % (k, sec[k]) for k in ("waist", "bottoms") if sec[k])
        if shown != "waist " + w:
            changes.append(("waist text", w, shown, "parsed from existing data"))
    return sec


def parse_women(s, changes):
    name = s["name"]
    sec = section(classify("women", s, changes), s)
    t = s["topSizes"]
    if name in WOMEN_TOPS:
        sec["tops"] = WOMEN_TOPS[name]
    elif not blank(t) and s["hasTops"]:
        sec["tops"] = tidy_sizes(t)
    if t and sec["tops"] != t:
        changes.append(("tops", t, sec["tops"] or "empty", "parsed from existing data"))

    b = s["bottomSizes"]
    if name in WOMEN_BOTTOMS:
        fields = WOMEN_BOTTOMS[name]
        sec.update(fields)
        shown = "; ".join("%s %s" % (k, v) for k, v in fields.items()) or "empty (description only; the note already says it)"
        changes.append(("bottoms text", b, shown, "parsed from existing data"))
    elif not blank(b) and s["hasBottoms"]:
        b2 = tidy_sizes(b)
        if re.match(r"^[\d/–\s]+$", b2):
            sec["womensSizes"] = b2
        else:
            sec["bottoms"] = b2
        changes.append(("bottoms text", b, ("womensSizes " if sec["womensSizes"] else "bottoms ") + b2, "parsed from existing data"))
    elif b and not blank(b):
        changes.append(("review", b, "", "bottoms text not used"))
    elif b and b not in ("N/A", "None"):
        changes.append(("bottoms text", b, "empty", "no value stated"))
    return sec


def main():
    args = sys.argv[1:]
    if "--force" not in args:
        raise SystemExit("Refusing to overwrite data/stores.json. See the note at the top of this file.")
    audit_path = next((a for a in args if a != "--force"), None)
    men = json.loads((SRC / "men.json").read_text(encoding="utf-8"))
    women = json.loads((SRC / "women.json").read_text(encoding="utf-8"))
    stores, audit = {}, []

    for directory, records, parse in (("men", men, parse_men), ("women", women, parse_women)):
        for s in records:
            changes = []
            sec = parse(s, changes)
            for field, label in (("topSizes", "tops"), ("waist", "waist"), ("inseamD", "inseam text"), ("bottomSizes", "bottoms text")):
                v = s.get(field)
                if v and blank(v) and v not in ("N/A", "None"):
                    changes.append((label, v, "empty", "no value stated"))
            rec = stores.setdefault(s["domain"], {
                "name": s["name"], "domain": s["domain"], "directory": directory,
                "url": s["url"], "affiliateUrl": None,
            })
            if rec["name"] != s["name"]:
                raise SystemExit("name mismatch for " + s["domain"])
            if directory == "women" and "men" in rec:
                rec["directory"] = "both"
                if rec["url"] != s["url"]:
                    # Keep both existing links: the shared URL is the site root.
                    rec["men"]["url"] = rec["url"]
                    rec["url"] = s["url"]
                    changes.append(("url", "men %s / women %s" % (rec["men"]["url"], s["url"]),
                                    "shared url %s; men's link kept as %s" % (s["url"], rec["men"]["url"]), "merged records"))
            rec[directory] = sec
            audit.append({"store": s["name"], "directory": directory, "changes": changes,
                          "status": sec["verification"]["status"]})

    out = sorted(stores.values(), key=lambda r: r["name"].lower())
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if audit_path:
        Path(audit_path).write_text(json.dumps(audit, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(len(out), "stores;", sum("men" in r for r in out), "men;", sum("women" in r for r in out), "women")


if __name__ == "__main__":
    main()
