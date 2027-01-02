#!/usr/bin/env python3
"""Validate TallFind store data for CI and local review."""

import json
import re
import unicodedata
from pathlib import Path
from urllib.parse import parse_qsl, urlparse

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"

ALLOWED_AFFILIATE_NETWORKS = {"amazon", "impact", "skimlinks", "cj"}
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

STORES_FILE = DATA_DIR / "stores.json"

DIRECTORIES = ("men", "women")
# "Big & Tall": ranges designed for larger and taller bodies, not exclusively tall.
CLASSIFICATIONS = {"Tall-Only", "Tall Section", "Big & Tall", "Runs Long", "Made to Measure"}
CATEGORIES = {"tops", "bottoms"}
VERIFICATION_STATUSES = {"verified", "unverified", "needs review"}

# Optional fields. An entry that leaves one out is read as Unknown, empty or null.
DETAILED_CATEGORIES = {
    "jeans", "trousers", "dresses", "tops", "jackets-coats", "activewear", "swimwear",
    "loungewear", "shoes", "suits-workwear", "shorts", "skirts", "knitwear", "underwear",
}
# During the transition "categories" (tops, bottoms) stays required, so the detailed list must agree with it.
DETAILED_NEEDS = {
    "tops": "tops", "knitwear": "tops",
    "jeans": "bottoms", "trousers": "bottoms", "shorts": "bottoms", "skirts": "bottoms",
}
UNKNOWN = "Unknown"
# region is the storefront the link leads to, not where the brand comes from.
REGION_CODES = {"US", "UK", "EU", "CA", "AU", "NO", "Global"}
# An entry is active unless it says otherwise. A suspended entry stays in the data but is hidden
# from the directories and counts; its store page says it is temporarily unavailable.
ENTRY_STATUSES = {"active", "suspended"}
PRICE_BANDS = {"budget", "mid", "premium", "luxury"}
OPTIONAL_TEXT_FIELDS = ("returnsNote", "heightRange", "dressSizeRange", "shoeSizeRange")
SECONDARY_LINK_FIELDS = {"label", "url"}
SECONDARY_LABEL_MAX = 40
# Query parameters that mark a tracked or affiliate link. Listing links must be clean.
AFFILIATE_PARAMS = {
    "tag", "ref", "aff", "affid", "aff_id", "affiliate", "affiliate_id", "partner", "irclickid", "irgwc",
    "clickid", "click_id", "cjevent", "cjdata", "awc", "sscid", "ranmid", "raneaid", "ransiteid",
    "subid", "sub_id", "gclid", "fbclid", "msclkid", "dclid", "skimlinks",
}
AFFILIATE_PARAM_PREFIXES = ("utm_",)

STORE_FIELDS = {"name", "domain", "directory", "url", "affiliateUrl", "men", "women", "slug"}
SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


def page_slug(name):
    """The address of a store's page: /stores/<slug>/. Mirrors storeSlug() in assets/app.js.

    Lower case; accents removed; "&" becomes "and"; apostrophes and full stops are dropped;
    every other run of characters that are not a-z or 0-9 becomes one hyphen.
    """
    text = unicodedata.normalize("NFKD", str(name or ""))
    text = "".join(ch for ch in text if not unicodedata.combining(ch)).lower()
    text = text.replace("&", " and ")
    text = re.sub(r"['’‘.]", "", text)
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-")


def is_suspended(section):
    """True when an entry is suspended: kept in the data, hidden from directories and counts."""
    return bool(section) and section.get("status") == "suspended"


def store_slug(store):
    """A store's page slug: its own "slug" field when set, else derived from its name."""
    return store.get("slug") or page_slug(store.get("name"))
SECTION_FIELDS = {
    "classification",
    "categories",
    "inseamMin",
    "inseamMax",
    "inseams",
    "waist",
    "tops",
    "bottoms",
    "womensSizes",
    "namedLengths",
    "note",
    "collectionUrl",
    "verification",
    "url",
}
SECTION_REQUIRED = SECTION_FIELDS - {"url"}
SECTION_OPTIONAL = {
    "categoriesDetailed",
    "region",
    "priceBand",
    "shipsTo",
    "returnsNote",
    "heightRange",
    "dressSizeRange",
    "shoeSizeRange",
    "secondaryLinks",
    "status",
}
SECTION_FIELDS = SECTION_FIELDS | SECTION_OPTIONAL
TEXT_FIELDS = ("waist", "tops", "bottoms", "womensSizes", "note")
VERIFICATION_FIELDS = {"status", "sourceUrl", "lastVerified"}

FEATURED_FILE = DATA_DIR / "featured.json"
AFFILIATES_FILE = DATA_DIR / "affiliates.json"

FEATURED_TEXT_FIELDS = ("section", "name", "domain", "blurb")


def load_json(path):
    with path.open(encoding="utf-8") as data_file:
        return json.load(data_file)


def valid_https_url(value):
    parsed = urlparse(str(value or ""))
    return parsed.scheme == "https" and bool(parsed.netloc)


def _is_number(value):
    # bool is a subclass of int; reject it so flags can't masquerade as numbers.
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def affiliate_params(url):
    """Names of tracking or affiliate query parameters in a URL."""
    names = [key.lower() for key, _ in parse_qsl(urlparse(str(url or "")).query, keep_blank_values=True)]
    return sorted({n for n in names if n in AFFILIATE_PARAMS or n.startswith(AFFILIATE_PARAM_PREFIXES)})


def _same_site(url, domain):
    host = (urlparse(str(url or "")).hostname or "").lower()
    domain = str(domain or "").strip().lower()
    return bool(domain) and (host == domain or host.endswith("." + domain))


def _check_optional(section, where, errors, directory, domain):
    """Validate the optional fields. Each may be left out."""
    categories = section.get("categories") if isinstance(section.get("categories"), list) else []

    if "categoriesDetailed" in section:
        detailed = section["categoriesDetailed"]
        if (not isinstance(detailed, list) or not detailed
                or not all(isinstance(v, str) for v in detailed) or set(detailed) - DETAILED_CATEGORIES):
            errors.append(f"{where} categoriesDetailed must be a list from: {', '.join(sorted(DETAILED_CATEGORIES))}")
        else:
            if len(set(detailed)) != len(detailed):
                errors.append(f"{where} categoriesDetailed lists a category twice")
            for value in detailed:
                need = DETAILED_NEEDS.get(value)
                if need and need not in categories:
                    errors.append(f"{where} categoriesDetailed has {value}, so categories must include {need}")

    if "status" in section and section["status"] not in ENTRY_STATUSES:
        errors.append(f"{where} status must be active or suspended: {section['status']}")

    if "region" in section and section["region"] not in REGION_CODES | {UNKNOWN}:
        errors.append(f"{where} has unknown region: {section['region']}")

    if "priceBand" in section and section["priceBand"] not in PRICE_BANDS | {UNKNOWN}:
        errors.append(f"{where} has unknown priceBand: {section['priceBand']}")

    if "shipsTo" in section:
        ships = section["shipsTo"]
        if (not isinstance(ships, list) or not ships
                or not all(isinstance(v, str) for v in ships) or set(ships) - (REGION_CODES | {UNKNOWN})):
            errors.append(f"{where} shipsTo must be a list of region codes, or [\"Unknown\"]")
        else:
            if len(set(ships)) != len(ships):
                errors.append(f"{where} shipsTo lists a region twice")
            if UNKNOWN in ships and len(ships) > 1:
                errors.append(f"{where} shipsTo cannot mix Unknown with region codes")

    for field in OPTIONAL_TEXT_FIELDS:
        value = section.get(field)
        if value is not None and (not isinstance(value, str) or not value.strip()):
            errors.append(f"{where} {field} must be text or null")
    if directory != "women" and section.get("dressSizeRange") is not None:
        errors.append(f"{where} dressSizeRange is for women's entries only")

    if "secondaryLinks" in section:
        links = section["secondaryLinks"]
        if not isinstance(links, list):
            errors.append(f"{where} secondaryLinks must be a list of label and url objects")
            return
        labels, urls = set(), set()
        for index, link in enumerate(links):
            at = f"{where} secondaryLinks[{index}]"
            if not isinstance(link, dict) or set(link) != SECONDARY_LINK_FIELDS:
                errors.append(f"{at} must have exactly label and url")
                continue
            label, url = link["label"], link["url"]
            if not isinstance(label, str) or not label.strip() or len(label) > SECONDARY_LABEL_MAX:
                errors.append(f"{at} label must be text of at most {SECONDARY_LABEL_MAX} characters")
            elif label.strip().lower() in labels:
                errors.append(f"{at} repeats a label: {label}")
            else:
                labels.add(label.strip().lower())
            if not isinstance(url, str) or not valid_https_url(url):
                errors.append(f"{at} has invalid or non-HTTPS url: {url}")
                continue
            if not _same_site(url, domain):
                errors.append(f"{at} url must be on the store's own site ({domain}): {url}")
            tracked = affiliate_params(url)
            if tracked:
                errors.append(f"{at} url has affiliate or tracking parameters ({', '.join(tracked)}): {url}")
            if url in urls or url == section.get("collectionUrl"):
                errors.append(f"{at} repeats a link already on this entry: {url}")
            urls.add(url)


def _check_section(section, where, errors, directory=None, domain=None):
    """Validate one directory's details inside a store record."""
    if not isinstance(section, dict):
        errors.append(f"{where} must be an object")
        return
    _check_optional(section, where, errors, directory, domain)
    for field in sorted(SECTION_REQUIRED - set(section)):
        errors.append(f"{where} missing required field: {field}")
    # Unknown-field detection catches typos like "inseaam" that would
    # otherwise pass silently and break the SPA's per-field rendering.
    for field in section:
        if field not in SECTION_FIELDS:
            errors.append(f"{where} unknown field: {field}")

    if section.get("classification") not in CLASSIFICATIONS:
        errors.append(f"{where} has unknown classification: {section.get('classification')}")

    categories = section.get("categories")
    if not isinstance(categories, list) or not categories or set(categories) - CATEGORIES:
        errors.append(f"{where} must offer tops, bottoms, or both")
        categories = []

    for field in ("inseamMin", "inseamMax"):
        if section.get(field) is not None and not _is_number(section.get(field)):
            errors.append(f"{where} {field} must be a number or null")
    inseams = section.get("inseams")
    if not isinstance(inseams, list) or not all(_is_number(v) for v in inseams):
        errors.append(f"{where} inseams must be a list of numbers")
        inseams = []
    low, high = section.get("inseamMin"), section.get("inseamMax")
    if _is_number(low) and not _is_number(high):
        errors.append(f"{where} has inseamMin without inseamMax")
    if _is_number(low) and _is_number(high) and low > high:
        errors.append(f"{where} inseamMin is greater than inseamMax")
    if inseams and (not _is_number(high) or max(inseams) != high):
        errors.append(f"{where} inseamMax must equal the longest listed inseam")

    named = section.get("namedLengths")
    if not isinstance(named, list) or not all(isinstance(v, str) and v.strip() for v in named):
        errors.append(f"{where} namedLengths must be a list of names")
        named = []

    # A store that sells no tall bottoms has no inseam or length to show.
    if "bottoms" not in categories:
        if _is_number(low) or _is_number(high) or inseams or named:
            errors.append(f"{where} is tops only, so it cannot have an inseam or named lengths")
        if section.get("bottoms") or section.get("womensSizes"):
            errors.append(f"{where} is tops only, so it cannot have bottoms sizes")
    if "tops" not in categories and section.get("tops"):
        errors.append(f"{where} has no tops, so tops must be empty")

    for field in TEXT_FIELDS:
        value = section.get(field)
        if value is not None and (not isinstance(value, str) or not value.strip()):
            errors.append(f"{where} {field} must be text or null")

    for field in ("collectionUrl", "url"):
        if section.get(field) is not None and not valid_https_url(section.get(field)):
            errors.append(f"{where} has invalid or non-HTTPS {field}: {section.get(field)}")

    verification = section.get("verification")
    if not isinstance(verification, dict) or set(verification) != VERIFICATION_FIELDS:
        errors.append(f"{where} verification must have status, sourceUrl and lastVerified")
        return
    status = verification.get("status")
    source = verification.get("sourceUrl")
    date = verification.get("lastVerified")
    if status not in VERIFICATION_STATUSES:
        errors.append(f"{where} has unknown verification status: {status}")
    if source is not None and not valid_https_url(source):
        errors.append(f"{where} has invalid or non-HTTPS verification sourceUrl: {source}")
    if date is not None and not (isinstance(date, str) and DATE_RE.match(date)):
        errors.append(f"{where} lastVerified must be a YYYY-MM-DD date or null")
    # A date without the page that was read is not a verification.
    if date is not None and source is None:
        errors.append(f"{where} has a lastVerified date without a verification sourceUrl")
    if status == "verified" and (date is None or source is None):
        errors.append(f"{where} is verified, so it needs a sourceUrl and a lastVerified date")


def validate_stores(stores):
    """Validate the parsed stores.json list. Returns a list of error strings."""
    errors = []
    if not isinstance(stores, list):
        errors.append("stores.json must contain a JSON list")
        return errors

    names = {}
    domains = {}
    slugs = {}
    for index, store in enumerate(stores):
        label = f"stores[{index}]"
        if not isinstance(store, dict):
            errors.append(f"{label} must be an object")
            continue

        for field in ("name", "domain", "directory", "url", "affiliateUrl"):
            if field not in store:
                errors.append(f"{label} missing required field: {field}")
        for field in store:
            if field not in STORE_FIELDS:
                errors.append(f"{label} unknown field: {field}")

        name = str(store.get("name") or "").strip()
        domain = str(store.get("domain") or "").strip().lower()

        if not name:
            errors.append(f"{label} name cannot be blank")
        else:
            name_key = name.lower()
            if name_key in names:
                errors.append(f"{label} duplicate store name: {name}")
            names[name_key] = index

        if not domain:
            errors.append(f"{label} domain cannot be blank")
        elif domain in domains:
            errors.append(f"{label} duplicate domain: {domain}")
        if domain:
            domains[domain] = index

        # Each store has one page at /stores/<slug>/. Two stores may never share an address.
        # A clash is fixed by giving one of them its own "slug", which then never changes.
        if "slug" in store and not (isinstance(store["slug"], str) and SLUG_RE.match(store["slug"])):
            errors.append(f"{label} slug must be lower-case letters and digits joined by single hyphens: {store['slug']}")
        elif name:
            slug = store_slug(store)
            if not slug:
                errors.append(f"{label} name gives an empty page slug, so it needs a slug field: {name}")
            elif slug in slugs:
                errors.append(f"{label} page slug \"{slug}\" is already used by {stores[slugs[slug]].get('name')}; "
                              f"give one of them a slug field: {name}")
            else:
                slugs[slug] = index

        if not valid_https_url(store.get("url")):
            errors.append(f"{label} has invalid or non-HTTPS URL: {store.get('url')}")
        if store.get("affiliateUrl") is not None and not valid_https_url(store.get("affiliateUrl")):
            errors.append(f"{label} has invalid or non-HTTPS affiliateUrl: {store.get('affiliateUrl')}")

        present = [d for d in DIRECTORIES if d in store]
        expected = "both" if len(present) == 2 else (present[0] if present else None)
        if not present:
            errors.append(f"{label} must be listed for men, women, or both: {name}")
        elif store.get("directory") != expected:
            errors.append(f"{label} directory should be {expected}: {name}")
        for directory in present:
            _check_section(store[directory], f"{label}.{directory} ({name})", errors, directory, domain)

    return errors


def validate_featured(entries):
    """Validate the parsed featured.json list. Returns a list of error strings."""
    errors = []
    if not isinstance(entries, list):
        errors.append("featured.json must contain a JSON list")
        return errors

    for index, entry in enumerate(entries):
        if not isinstance(entry, dict):
            errors.append(f"featured[{index}] must be an object")
            continue
        for field in FEATURED_TEXT_FIELDS:
            if not str(entry.get(field) or "").strip():
                errors.append(f"featured[{index}] {field} cannot be blank")
        if not valid_https_url(entry.get("url")):
            errors.append(f"featured[{index}] has invalid or non-HTTPS URL: {entry.get('url')}")

    return errors


def validate_affiliates(config):
    """Validate the parsed affiliates.json object. Returns a list of error strings."""
    errors = []
    if not isinstance(config, dict):
        errors.append("affiliates.json must contain a JSON object")
        return errors

    for slug, cfg in config.items():
        if not isinstance(cfg, dict):
            errors.append(f"affiliates[{slug}] must be an object")
            continue
        network = cfg.get("network")
        if network is not None and network not in ALLOWED_AFFILIATE_NETWORKS:
            errors.append(f"affiliates[{slug}] has unknown network: {network}")
        params = cfg.get("params")
        if params is not None and not isinstance(params, dict):
            errors.append(f"affiliates[{slug}] params must be an object")

    return errors


def _slug_for(name):
    """Derive the affiliate slug from a store name (mirrors affiliate.js slugFor)."""
    import re

    s = name.lower()
    s = s.replace("&", " and ")
    s = re.sub(r"[^a-z0-9]+", "-", s)
    s = s.strip("-")
    return s


def cross_check_affiliate_slugs(affiliate_config, all_stores):
    """Check that every key in affiliates.json matches a slug derivable from a store."""
    errors = []
    known_slugs = {_slug_for(s["name"]) for s in all_stores if isinstance(s, dict) and s.get("name")}
    for slug in affiliate_config:
        if slug not in known_slugs:
            errors.append(
                f"affiliates[{slug}] does not match any store slug in stores.json"
            )
    return errors


def validate_all():
    """Load every data file and return the aggregated list of error strings."""
    errors = []
    all_stores = load_json(STORES_FILE)
    errors.extend(validate_stores(all_stores))
    if not isinstance(all_stores, list):
        all_stores = []
    errors.extend(validate_featured(load_json(FEATURED_FILE)))
    affiliate_config = load_json(AFFILIATES_FILE)
    errors.extend(validate_affiliates(affiliate_config))
    if isinstance(affiliate_config, dict):
        errors.extend(cross_check_affiliate_slugs(affiliate_config, all_stores))
    return errors


def main():
    errors = validate_all()
    if errors:
        print("Data validation failed:")
        for error in errors:
            print(f"- {error}")
        raise SystemExit(1)
    print("Data validation passed.")


if __name__ == "__main__":
    main()
