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


# ── Optional schema fields ────────────────────────────────────────────────────

def section_errors(directory="men", **fields):
    store = valid_store()
    if directory == "women":
        store["directory"] = "women"
        store["women"] = store.pop("men")
    store[directory].update(fields)
    return vd.validate_stores([store])


def test_optional_fields_may_all_be_left_out():
    assert vd.validate_stores([valid_store()]) == []
    assert not (vd.SECTION_OPTIONAL & vd.SECTION_REQUIRED)


def test_optional_fields_accept_valid_values():
    assert section_errors(
        "women",
        categoriesDetailed=["jeans", "dresses", "tops", "shoes"],
        region="UK",
        priceBand="mid",
        shipsTo=["UK", "EU"],
        returnsNote="Example text",
        heightRange="Example text",
        dressSizeRange="Example text",
        shoeSizeRange="Example text",
        secondaryLinks=[{"label": "Tall shirts", "url": "https://www.testtall.com/shirts?cid=12"}],
    ) == []


def test_unknown_is_accepted_for_region_price_and_shipping():
    assert section_errors(region="Unknown", priceBand="Unknown", shipsTo=["Unknown"]) == []


def test_text_fields_accept_null():
    assert section_errors("women", returnsNote=None, heightRange=None, dressSizeRange=None, shoeSizeRange=None) == []


def test_every_detailed_category_is_accepted():
    assert len(vd.DETAILED_CATEGORIES) == 14
    for category in vd.DETAILED_CATEGORIES:
        assert section_errors(categoriesDetailed=[category]) == [], category


def test_detailed_categories_reject_unlisted_empty_and_repeated():
    assert any("categoriesDetailed must be a list" in e for e in section_errors(categoriesDetailed=["hats"]))
    assert any("categoriesDetailed must be a list" in e for e in section_errors(categoriesDetailed=[]))
    assert any("categoriesDetailed must be a list" in e for e in section_errors(categoriesDetailed="jeans"))
    assert any("twice" in e for e in section_errors(categoriesDetailed=["jeans", "jeans"]))


def test_detailed_categories_must_agree_with_categories():
    errors = section_errors(categories=["tops"], inseamMax=None, waist=None, categoriesDetailed=["jeans"])
    assert any("categories must include bottoms" in e for e in errors)
    errors = section_errors(categories=["bottoms"], tops=None, categoriesDetailed=["knitwear"])
    assert any("categories must include tops" in e for e in errors)
    assert section_errors(categories=["tops"], inseamMax=None, waist=None, categoriesDetailed=["tops", "shoes"]) == []


def test_region_and_price_band_reject_unlisted_values():
    assert any("unknown region" in e for e in section_errors(region="England"))
    assert any("unknown region" in e for e in section_errors(region="uk"))
    assert any("unknown region" in e for e in section_errors(region=None))
    assert any("unknown priceBand" in e for e in section_errors(priceBand="cheap"))


def test_ships_to_rules():
    assert any("shipsTo must be a list" in e for e in section_errors(shipsTo="UK"))
    assert any("shipsTo must be a list" in e for e in section_errors(shipsTo=[]))
    assert any("shipsTo must be a list" in e for e in section_errors(shipsTo=["Mars"]))
    assert any("twice" in e for e in section_errors(shipsTo=["UK", "UK"]))
    assert any("cannot mix Unknown" in e for e in section_errors(shipsTo=["Unknown", "UK"]))
    assert section_errors(shipsTo=["Global"]) == []


def test_optional_text_fields_reject_blank_and_non_text():
    for field in vd.OPTIONAL_TEXT_FIELDS:
        directory = "women" if field == "dressSizeRange" else "men"
        assert any(f"{field} must be text or null" in e for e in section_errors(directory, **{field: "  "})), field
        assert any(f"{field} must be text or null" in e for e in section_errors(directory, **{field: 12})), field


def test_dress_size_range_is_for_womens_entries_only():
    assert any("women's entries only" in e for e in section_errors("men", dressSizeRange="Example text"))
    assert section_errors("men", dressSizeRange=None) == []


def test_secondary_links_shape():
    assert any("must be a list" in e for e in section_errors(secondaryLinks={"label": "a", "url": "b"}))
    assert any("exactly label and url" in e for e in section_errors(secondaryLinks=[{"label": "Tall shirts"}]))
    assert any("exactly label and url" in e for e in section_errors(
        secondaryLinks=[{"label": "Tall shirts", "url": "https://www.testtall.com/a", "rel": "x"}]))
    assert any("label must be text" in e for e in section_errors(
        secondaryLinks=[{"label": " ", "url": "https://www.testtall.com/a"}]))
    assert any("label must be text" in e for e in section_errors(
        secondaryLinks=[{"label": "x" * 41, "url": "https://www.testtall.com/a"}]))
    assert section_errors(secondaryLinks=[]) == []


def test_secondary_links_need_a_valid_https_url_on_the_stores_site():
    assert any("invalid or non-HTTPS url" in e for e in section_errors(
        secondaryLinks=[{"label": "Tall shirts", "url": "http://www.testtall.com/a"}]))
    assert any("invalid or non-HTTPS url" in e for e in section_errors(
        secondaryLinks=[{"label": "Tall shirts", "url": "not a url"}]))
    assert any("store's own site" in e for e in section_errors(
        secondaryLinks=[{"label": "Tall shirts", "url": "https://click.network.example/testtall.com"}]))
    assert any("store's own site" in e for e in section_errors(
        secondaryLinks=[{"label": "Tall shirts", "url": "https://nottesttall.com/a"}]))


def test_secondary_links_reject_affiliate_parameters():
    for query in ("utm_source=x", "tag=abc-20", "ref=partner", "irclickid=1", "AFFID=9", "cid=1&gclid=2"):
        errors = section_errors(secondaryLinks=[{"label": "Tall shirts", "url": f"https://www.testtall.com/a?{query}"}])
        assert any("affiliate or tracking parameters" in e for e in errors), query
    assert vd.affiliate_params("https://www.testtall.com/a?cid=1126983&facet=lengths") == []


def test_secondary_links_reject_repeats():
    assert any("repeats a label" in e for e in section_errors(secondaryLinks=[
        {"label": "Tall shirts", "url": "https://www.testtall.com/a"},
        {"label": "tall shirts", "url": "https://www.testtall.com/b"}]))
    assert any("repeats a link" in e for e in section_errors(secondaryLinks=[
        {"label": "One", "url": "https://www.testtall.com/a"},
        {"label": "Two", "url": "https://www.testtall.com/a"}]))
    assert any("repeats a link" in e for e in section_errors(
        collectionUrl="https://www.testtall.com/a",
        secondaryLinks=[{"label": "One", "url": "https://www.testtall.com/a"}]))


def test_unknown_section_field_is_still_rejected():
    assert any("unknown field: regions" in e for e in section_errors(regions="UK"))


def test_status_may_be_active_or_suspended_and_nothing_else():
    assert section_errors(status="active") == []
    assert section_errors(status="suspended") == []
    assert any("status must be active or suspended" in e for e in section_errors(status="paused"))
    assert any("status must be active or suspended" in e for e in section_errors(status=None))


def test_status_is_optional_and_defaults_to_active():
    assert section_errors() == []
    assert vd.is_suspended({"status": "suspended"}) is True
    assert vd.is_suspended({"status": "active"}) is False
    assert vd.is_suspended({}) is False


def test_norway_is_a_region_code():
    assert section_errors(region="NO") == []
    assert section_errors(shipsTo=["NO", "UK"]) == []
    assert any("unknown region" in e for e in section_errors(region="SE"))
