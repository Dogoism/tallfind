"""Tests for tools/validate_data.py.

Run with: pytest tools/
"""

import copy

import validate_data as vd



def valid_section(**overrides):
    section = {
        "classification": "Tall-Only",
        "categories": ["tops", "bottoms"],
        "inseamMin": None,
        "inseamMax": 38,
        "inseams": [],
        "waist": "30–40″",
        "tops": "Tall M–3XL",
        "bottoms": None,
        "womensSizes": None,
        "namedLengths": [],
        "note": None,
        "collectionUrl": None,
        "verification": {"status": "unverified", "sourceUrl": None, "lastVerified": None},
    }
    section.update(overrides)
    return section


def valid_store(**overrides):
    store = {
        "name": "Test Tall Co",
        "domain": "testtall.com",
        "directory": "men",
        "url": "https://www.testtall.com",
        "affiliateUrl": None,
        "men": valid_section(),
    }
    store.update(overrides)
    return store


def check(*stores):
    return vd.validate_stores(list(stores))


def men(**section_overrides):
    return check(valid_store(men=valid_section(**section_overrides)))


# ── Happy path ────────────────────────────────────────────────────────────────

def test_valid_store_has_no_errors():
    assert check(valid_store()) == []


def test_store_in_both_directories_has_no_errors():
    store = valid_store(directory="both", women=valid_section(inseamMax=None, waist=None, womensSizes="0–18"))
    assert check(store) == []


def test_real_data_passes():
    assert vd.validate_all() == []


# ── Record shape ──────────────────────────────────────────────────────────────

def test_non_list_is_rejected():
    assert any("must contain a JSON list" in e for e in vd.validate_stores({"not": "a list"}))


def test_non_object_entry_is_rejected():
    assert any("must be an object" in e for e in vd.validate_stores(["nope"]))


def test_duplicate_name_is_rejected():
    errors = check(valid_store(domain="a.com"), valid_store(domain="b.com"))
    assert any("duplicate store name" in e for e in errors)


def test_duplicate_domain_is_rejected():
    errors = check(valid_store(name="A"), valid_store(name="B"))
    assert any("duplicate domain" in e for e in errors)


def test_non_https_url_is_rejected():
    assert any("non-HTTPS URL" in e for e in check(valid_store(url="http://insecure.com")))


def test_missing_required_field_is_rejected():
    store = valid_store()
    del store["domain"]
    assert any("missing required field: domain" in e for e in check(store))


def test_blank_name_is_rejected():
    assert any("name cannot be blank" in e for e in check(valid_store(name="   ")))


def test_unknown_store_field_is_rejected():
    assert any("unknown field: inseaam" in e for e in check(valid_store(inseaam=38)))


def test_unknown_section_field_is_rejected():
    assert any("unknown field: inseaam" in e for e in men(inseaam=38))


def test_store_without_a_directory_is_rejected():
    store = valid_store()
    del store["men"]
    assert any("must be listed for men, women, or both" in e for e in check(store))


def test_directory_must_match_sections():
    assert any("directory should be men" in e for e in check(valid_store(directory="both")))


# ── Directory details ─────────────────────────────────────────────────────────

def test_unknown_classification_is_rejected():
    assert any("unknown classification" in e for e in men(classification="Tall-ish"))


def test_every_classification_in_use_is_accepted():
    for name in ("Tall-Only", "Tall Section", "Big & Tall", "Runs Long", "Made to Measure"):
        assert men(classification=name) == [], name


def test_big_and_tall_must_be_spelled_exactly():
    for name in ("Big and Tall", "Big & tall", "Big&Tall"):
        assert any("unknown classification" in e for e in men(classification=name)), name


def test_no_tops_and_no_bottoms_is_rejected():
    errors = men(categories=[], inseamMax=None, waist=None, tops=None)
    assert any("must offer tops, bottoms, or both" in e for e in errors)


def test_non_numeric_inseam_is_rejected():
    assert any("inseamMax must be a number or null" in e for e in men(inseamMax="38"))


def test_null_inseam_is_allowed():
    assert men(inseamMax=None) == []


def test_bool_inseam_is_rejected():
    assert any("inseamMax must be a number or null" in e for e in men(inseamMax=True))


def test_tops_only_store_cannot_have_an_inseam():
    errors = men(categories=["tops"], inseamMax=32, waist=None)
    assert any("cannot have an inseam" in e for e in errors)


def test_tops_only_store_cannot_have_named_lengths():
    errors = men(categories=["tops"], inseamMax=None, waist=None, namedLengths=["Long"])
    assert any("cannot have an inseam or named lengths" in e for e in errors)


def test_store_without_tops_cannot_have_tops_sizes():
    assert any("tops must be empty" in e for e in men(categories=["bottoms"]))


def test_inseam_min_needs_a_max():
    assert any("inseamMin without inseamMax" in e for e in men(inseamMin=34, inseamMax=None))


def test_inseam_min_above_max_is_rejected():
    assert any("greater than inseamMax" in e for e in men(inseamMin=40, inseamMax=38))


def test_listed_inseams_must_match_the_max():
    assert any("longest listed inseam" in e for e in men(inseams=[34, 36], inseamMax=38))


def test_blank_text_is_rejected():
    assert any("waist must be text or null" in e for e in men(waist="  "))


# ── Verification ──────────────────────────────────────────────────────────────

def verification(**overrides):
    value = {"status": "unverified", "sourceUrl": None, "lastVerified": None}
    value.update(overrides)
    return value


def test_date_without_source_is_rejected():
    errors = men(verification=verification(lastVerified="2026-12-31"))
    assert any("without a verification sourceUrl" in e for e in errors)


def test_verified_needs_source_and_date():
    errors = men(verification=verification(status="verified"))
    assert any("needs a sourceUrl and a lastVerified date" in e for e in errors)


def test_verified_with_source_and_date_is_allowed():
    value = verification(status="verified", sourceUrl="https://www.testtall.com/size-guide", lastVerified="2026-12-31")
    assert men(verification=value) == []


def test_unknown_verification_status_is_rejected():
    assert any("unknown verification status" in e for e in men(verification=verification(status="checked")))


def test_malformed_date_is_rejected():
    value = verification(sourceUrl="https://www.testtall.com/size-guide", lastVerified="December 2026")
    assert any("YYYY-MM-DD" in e for e in men(verification=value))


# ── featured.json ─────────────────────────────────────────────────────────────

def valid_featured(**overrides):
    entry = {
        "section": "Men's & Women's Pick",
        "name": "American Tall",
        "domain": "americantall.com",
        "url": "https://www.americantall.com",
        "blurb": "A broad dedicated tall range.",
    }
    entry.update(overrides)
    return entry


def test_valid_featured_has_no_errors():
    assert vd.validate_featured([valid_featured()]) == []


def test_featured_blank_field_is_rejected():
    errors = vd.validate_featured([valid_featured(blurb="  ")])
    assert any("blurb cannot be blank" in e for e in errors)


def test_featured_non_https_url_is_rejected():
    errors = vd.validate_featured([valid_featured(url="http://x.com")])
    assert any("non-HTTPS URL" in e for e in errors)


def test_featured_non_list_is_rejected():
    errors = vd.validate_featured({"not": "a list"})
    assert any("must contain a JSON list" in e for e in errors)


# ── affiliates.json ───────────────────────────────────────────────────────────

def test_empty_affiliates_is_valid():
    assert vd.validate_affiliates({}) == []


def test_valid_affiliate_entry():
    cfg = {"american-tall": {"network": "amazon", "id": "tag-20", "params": {"ref": "x"}}}
    assert vd.validate_affiliates(cfg) == []


def test_affiliate_unknown_network_is_rejected():
    errors = vd.validate_affiliates({"x": {"network": "bogus"}})
    assert any("unknown network: bogus" in e for e in errors)


def test_affiliate_bad_params_shape_is_rejected():
    errors = vd.validate_affiliates({"x": {"network": "amazon", "params": ["nope"]}})
    assert any("params must be an object" in e for e in errors)


def test_affiliate_non_object_value_is_rejected():
    errors = vd.validate_affiliates({"x": "nope"})
    assert any("must be an object" in e for e in errors)


def test_affiliates_non_object_is_rejected():
    errors = vd.validate_affiliates(["nope"])
    assert any("must contain a JSON object" in e for e in errors)


# Guard against accidental shared-state mutation between helpers.
def test_helpers_return_independent_copies():
    a = valid_store()
    b = valid_store()
    a["name"] = "Changed"
    assert b["name"] == "Test Tall Co"
    assert copy.deepcopy(a) != b
