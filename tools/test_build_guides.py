"""Tests for tools/build_guides.py."""
import re
from pathlib import Path

import pytest

import build_guides as guides

ROOT = Path(__file__).resolve().parents[1]


def test_committed_pages_are_up_to_date():
    assert (ROOT / "guides/index.html").read_text(encoding="utf-8") == guides.index_html()
    for guide in guides.GUIDES:
        page = ROOT / "guides" / guide["slug"] / "index.html"
        assert page.read_text(encoding="utf-8") == guides.guide_html(guide), guide["slug"]


def test_build_is_deterministic_and_keeps_other_sitemap_entries(tmp_path):
    (tmp_path / "sitemap.xml").write_text((ROOT / "sitemap.xml").read_text(encoding="utf-8"), encoding="utf-8")
    assert guides.build_all(tmp_path) == 3
    first = (tmp_path / "sitemap.xml").read_text(encoding="utf-8")
    assert first == (ROOT / "sitemap.xml").read_text(encoding="utf-8")
    (tmp_path / "guides/stale").mkdir()
    guides.build_all(tmp_path)
    assert (tmp_path / "sitemap.xml").read_text(encoding="utf-8") == first
    assert sorted(p.name for p in (tmp_path / "guides").iterdir()) == sorted(["index.html"] + [g["slug"] for g in guides.GUIDES])
    assert first.count("/guides/") == 4 and first.count("/stores/") == 86


def test_word_counts_are_in_range_and_there_is_no_em_dash():
    for guide in guides.GUIDES:
        assert 800 <= guides.word_count(guide["slug"]) <= 1800, guide["slug"]
        assert "\u2014" not in guides.guide_html(guide)
    assert "\u2014" not in guides.index_html()


def test_retailer_links_must_be_plain_https(tmp_path, monkeypatch):
    monkeypatch.setattr(guides, "SRC", tmp_path)
    (tmp_path / "x.html").write_text("<p>[[ext:https://example.com/a?ref=aff|A]]</p>", encoding="utf-8")
    with pytest.raises(ValueError):
        guides.body_html("x")
    (tmp_path / "y.html").write_text("<p>[[unknown]]</p>", encoding="utf-8")
    with pytest.raises(ValueError):
        guides.body_html("y")
    (tmp_path / "z.html").write_text("<p>[[ext:https://example.com/a|A]]</p>", encoding="utf-8")
    assert 'rel="noopener noreferrer"' in guides.body_html("z") and "sponsored" not in guides.body_html("z")


def test_titles_and_descriptions_fit_search_results():
    for guide in guides.GUIDES:
        assert len(guide["title"] + " | Tallfind") <= 65, guide["slug"]
        assert 70 <= len(guide["description"]) <= 160, guide["slug"]
    assert not re.search(r"\b(best|guaranteed|cheapest)\b", " ".join(g["title"] + g["description"] for g in guides.GUIDES), re.I)
