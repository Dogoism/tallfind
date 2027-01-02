"""Tests for tools/build_store_pages.py and the page slug rules.

Run with: pytest tools/
"""

import copy
import json
from pathlib import Path

import build_store_pages as pages
import validate_data as vd
from test_validate_data import valid_section, valid_store

ROOT = Path(__file__).resolve().parents[1]
STORES = json.loads((ROOT / "data/stores.json").read_text(encoding="utf-8"))


def test_slug_rules():
    cases = {
        "ASOS": "asos",
        "Abercrombie & Fitch": "abercrombie-and-fitch",
        "Levi's": "levis",
        "Kohl’s": "kohls",
        "Lands' End": "lands-end",
        "L.L.Bean": "llbean",
        "J. Crew": "j-crew",
        "J.Hilburn": "jhilburn",
        "Duluth Trading Co.": "duluth-trading-co",
        "Mizzen+Main": "mizzen-main",
        "Johnnie-O": "johnnie-o",
        "  Café  Élan  ": "cafe-elan",
        "A / B -- C": "a-b-c",
    }
    for name, slug in cases.items():
        assert vd.page_slug(name) == slug, name


def test_every_store_has_a_unique_valid_slug():
    slugs = [vd.store_slug(s) for s in STORES]
    assert len(set(slugs)) == len(STORES) == 92
    assert all(vd.SLUG_RE.match(s) for s in slugs)


def test_validator_rejects_a_slug_collision():
    a = valid_store()
    b = valid_store(name="Test-Tall Co.", domain="other.com", url="https://www.other.com")
    errors = vd.validate_stores([a, b])
    assert any('page slug "test-tall-co" is already used by Test Tall Co' in e for e in errors)


def test_a_slug_field_resolves_a_collision_and_is_stable():
    a = valid_store()
    b = valid_store(name="Test-Tall Co.", domain="other.com", url="https://www.other.com", slug="test-tall-co-uk")
    assert vd.validate_stores([a, b]) == []
    assert vd.store_slug(b) == "test-tall-co-uk"
    assert vd.store_slug(a) == "test-tall-co"


def test_slug_field_must_be_well_formed():
    for bad in ("Test", "test--co", "-test", "test co", "", 12):
        assert any("slug must be lower-case" in e for e in vd.validate_stores([valid_store(slug=bad)])), bad


def test_a_name_with_no_letters_needs_a_slug_field():
    assert any("empty page slug" in e for e in vd.validate_stores([valid_store(name="+++")]))


def test_shop_label_wording():
    label = lambda **kw: pages.shop_label(valid_section(**kw))
    assert label(classification="Made to Measure") == "Explore made to measure"
    assert label(classification="Made to Measure", collectionUrl="https://x.com/tall") == "Explore made to measure"
    assert label(classification="Tall-Only") == "Visit store"
    assert label(classification="Big & Tall") == "Visit store"
    assert label(classification="Big & Tall", collectionUrl="https://x.com/big-tall") == "Shop Big & Tall"
    assert label(classification="Tall Section", collectionUrl="https://x.com/tall") == "Shop tall collection"
    assert label(classification="Tall Section", collectionUrl="https://x.com/jeans/tall") == "Shop tall jeans"
    assert label(classification="Tall Section", collectionUrl="https://x.com/c/jeans-pants/tall") == "Shop tall jeans and pants"
    assert label(classification="Tall Section", collectionUrl="https://x.com/tall", categoriesDetailed=["jeans"]) == "Shop tall jeans"
    # A query string that mentions jeans does not change the wording; only the path is read.
    assert label(classification="Tall Section", collectionUrl="https://x.com/tall?q=jeans") == "Shop tall collection"


def _store(name, classification, directory="men", **section):
    return {"name": name, "domain": name.lower() + ".com", "directory": directory, "url": f"https://{name.lower()}.com",
            "affiliateUrl": None, directory: valid_section(classification=classification, **section)}


def test_similar_stores_order_and_limit():
    target = _store("Target", "Tall Section", categoriesDetailed=["jeans", "tops"])
    others = [
        _store("Zed", "Tall Section"),
        _store("Amy", "Tall-Only", categoriesDetailed=["jeans", "tops"]),
        _store("Bob", "Tall Section", categoriesDetailed=["jeans"]),
        _store("Cat", "Tall Section", categoriesDetailed=["jeans", "tops"]),
        _store("Dan", "Tall Section", categories=["tops"], inseamMax=None, waist=None),
        _store("Eve", "Tall Section"),
        _store("Fay", "Tall Section"),
        _store("Gus", "Tall Section"),
        _store("Her", "Tall Section", directory="women"),
    ]
    names = [s["name"] for s in pages.similar_stores([target] + others, target, "men")]
    # Same classification first; most shared detailed categories; most shared tops/bottoms; then name.
    assert names == ["Cat", "Bob", "Eve", "Fay", "Gus", "Zed"]
    assert len(names) == pages.SIMILAR_MAX


def test_similar_stores_fill_from_other_classifications_last():
    target = _store("Target", "Made to Measure")
    others = [_store("Amy", "Tall-Only"), _store("Bob", "Made to Measure"), _store("Cat", "Runs Long")]
    assert [s["name"] for s in pages.similar_stores([target] + others, target, "men")] == ["Bob", "Amy", "Cat"]


def test_similar_stores_do_not_depend_on_data_order():
    target = next(s for s in STORES if s["name"] == "Gap")
    forward = [s["name"] for s in pages.similar_stores(STORES, target, "men")]
    backward = [s["name"] for s in pages.similar_stores(list(reversed(STORES)), target, "men")]
    assert forward == backward


def test_build_is_deterministic_and_complete(tmp_path):
    first, second = tmp_path / "a", tmp_path / "b"
    for root in (first, second):
        root.mkdir()
        (root / "sitemap.xml").write_text((ROOT / "sitemap.xml").read_text(encoding="utf-8"), encoding="utf-8")
        assert pages.build_all(copy.deepcopy(STORES), root) == 92
    a = {p.relative_to(first): p.read_bytes() for p in sorted(first.rglob("*")) if p.is_file()}
    b = {p.relative_to(second): p.read_bytes() for p in sorted(second.rglob("*")) if p.is_file()}
    assert a == b
    assert len([p for p in a if p.name == "index.html"]) == 92


def test_committed_pages_and_sitemap_are_up_to_date(tmp_path):
    (tmp_path / "sitemap.xml").write_text((ROOT / "sitemap.xml").read_text(encoding="utf-8"), encoding="utf-8")
    pages.build_all(STORES, tmp_path)
    assert (tmp_path / "sitemap.xml").read_text(encoding="utf-8") == (ROOT / "sitemap.xml").read_text(encoding="utf-8")
    for store in STORES:
        rel = Path("stores") / vd.store_slug(store) / "index.html"
        assert (tmp_path / rel).read_text(encoding="utf-8") == (ROOT / rel).read_text(encoding="utf-8"), rel


def test_rebuild_removes_a_page_for_a_store_that_is_gone(tmp_path):
    (tmp_path / "sitemap.xml").write_text((ROOT / "sitemap.xml").read_text(encoding="utf-8"), encoding="utf-8")
    pages.build_all(STORES, tmp_path)
    assert (tmp_path / "stores" / "asos").exists()
    pages.build_all([s for s in STORES if s["name"] != "ASOS"], tmp_path)
    assert not (tmp_path / "stores" / "asos").exists()
    assert "/stores/asos/" not in (tmp_path / "sitemap.xml").read_text(encoding="utf-8")
    assert len(list((tmp_path / "stores").iterdir())) == 91


def test_no_em_dashes_and_no_sponsored_links_in_any_page():
    for store in STORES:
        html = pages.page_html(STORES, store)
        assert "\u2014" not in html, store["name"]
        assert "sponsored" not in html, store["name"]


def test_names_are_escaped():
    store = next(s for s in STORES if s["name"] == "Abercrombie & Fitch")
    html = pages.page_html(STORES, store)
    assert "<h1 class=\"store-name\">Abercrombie &amp; Fitch</h1>" in html
    assert "report=Abercrombie%20%26%20Fitch" in html


def test_suspended_entries_are_left_out_of_similar_stores_and_sitemap(tmp_path):
    suspended = [s for s in STORES if pages.all_suspended(s)]
    assert sorted(s["name"] for s in suspended) == ["Above The Crowd", "DiMiLOC", "Doubs Clothing", "Navas", "Taylor Tall", "eShakti"]
    for store in STORES:
        for key in pages.DIRECTORIES:
            if store.get(key):
                assert not any(vd.is_suspended(o[key]) for o in pages.similar_stores(STORES, store, key)), store["name"]
    (tmp_path / "sitemap.xml").write_text((ROOT / "sitemap.xml").read_text(encoding="utf-8"), encoding="utf-8")
    pages.build_all(STORES, tmp_path)
    sitemap = (tmp_path / "sitemap.xml").read_text(encoding="utf-8")
    assert sitemap.count("/stores/") == 86
    for store in suspended:
        assert f"/stores/{vd.store_slug(store)}/" not in sitemap
        html = pages.page_html(STORES, store)
        assert "Temporarily unavailable." in html and 'class="shop-btn"' not in html and 'content="noindex"' in html


def test_static_directories_skip_suspended_entries():
    import build_directories
    navas = next(s for s in STORES if s["name"] == "Navas")
    assert vd.is_suspended(navas["men"])
    men = (ROOT / "men/index.html").read_text(encoding="utf-8")
    assert "/stores/navas/" not in men and men.count('class="store-card"') == 53
    assert (ROOT / "women/index.html").read_text(encoding="utf-8").count('class="store-card"') == 46
    assert build_directories.REGION_BADGE == {"NO": "Norway"}
