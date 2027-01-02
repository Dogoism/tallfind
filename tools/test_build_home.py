"""Tests for tools/build_home.py."""
import copy
import json
from pathlib import Path

import build_home as home

ROOT = Path(__file__).resolve().parents[1]
STORES = json.loads((ROOT / "data/stores.json").read_text(encoding="utf-8"))
INDEX = (ROOT / "index.html").read_text(encoding="utf-8")


def test_counts_leave_suspended_entries_out():
    assert home.home_stats(STORES) == {"men": 53, "women": 46, "stores": 86}
    assert len(STORES) == 92


def test_a_newly_suspended_entry_lowers_the_counts():
    stores = copy.deepcopy(STORES)
    two_tall = next(s for s in stores if s["name"] == "2Tall")
    two_tall["men"]["status"] = "suspended"
    assert home.home_stats(stores) == {"men": 52, "women": 46, "stores": 85}
    both = next(s for s in stores if s.get("men") and s.get("women") and not home.is_suspended(s["men"]))
    both["men"]["status"] = "suspended"
    assert home.home_stats(stores) == {"men": 51, "women": 46, "stores": 85}


def test_committed_index_is_up_to_date():
    assert home.render(INDEX, STORES) == INDEX


def test_render_writes_the_count_everywhere():
    stores = copy.deepcopy(STORES)[:10]
    stats = home.home_stats(stores)
    html = home.render(INDEX, stores)
    assert html.count(f"Discover {stats['stores']} stores") == 7
    assert "Discover 86 stores" not in html
    assert f"Men’s tall stores ({stats['men']})" in html


def test_a_missing_marker_is_an_error():
    try:
        home.render(INDEX.replace("<!-- home:og -->", ""), STORES)
    except ValueError as error:
        assert "home:og" in str(error)
    else:
        raise AssertionError("expected an error")


def test_generated_text_has_no_em_dash_and_no_verification_claim():
    text = "".join(home.regions(home.home_stats(STORES)).values())
    assert "\u2014" not in text
    assert "verified" not in text.lower()
