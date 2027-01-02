"""Tests for tools/build_info_pages.py."""
import json
from pathlib import Path

import build_home as home
import build_info_pages as info

ROOT = Path(__file__).resolve().parents[1]
STORES = json.loads((ROOT / "data/stores.json").read_text(encoding="utf-8"))


def test_committed_pages_are_up_to_date():
    assert (ROOT / "resources/index.html").read_text(encoding="utf-8") == info.resources_html()
    assert (ROOT / "partnerships/index.html").read_text(encoding="utf-8") == info.partnerships_html(STORES)


def test_counts_leave_out_suspended_entries_and_match_the_homepage():
    stats = home.home_stats(STORES)
    rows = info.class_counts(STORES)
    assert sum(r[1] for r in rows) == stats["men"]
    assert sum(r[2] for r in rows) == stats["women"]
    one = [{"name": "A", "men": {"classification": "Tall-Only", "status": "suspended"},
            "women": {"classification": "Tall-Only"}}]
    assert info.class_counts(one)[0] == ("Tall-Only", 0, 1)
    assert "lists <strong>1 stores</strong>: 0 men's listings and 1 women's listings" in info.partnerships_main(one)


def test_sitemap_entry_is_added_once(tmp_path):
    (tmp_path / "sitemap.xml").write_text((ROOT / "sitemap.xml").read_text(encoding="utf-8"), encoding="utf-8")
    info.build_all(STORES, tmp_path)
    info.build_all(STORES, tmp_path)
    text = (tmp_path / "sitemap.xml").read_text(encoding="utf-8")
    assert text.count("/partnerships/") == 1
    assert text == (ROOT / "sitemap.xml").read_text(encoding="utf-8")


def test_no_em_dash_and_external_links_are_plain():
    for html in (info.resources_html(), info.partnerships_html(STORES)):
        assert "\u2014" not in html
    for item in info.EXTERNAL:
        assert item["url"].startswith("https://") and "?" not in item["url"] and item["checked"]
