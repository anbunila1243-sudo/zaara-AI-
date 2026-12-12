"""Tests for SQLite notes tools."""

from __future__ import annotations

from pathlib import Path

from tools.notes import list_notes, save_note


def test_notes_save_and_list_round_trip(tmp_path: Path) -> None:
    """Notes saved to temporary SQLite database appear in list_notes."""
    db_file = tmp_path / "test_jarvis.db"

    assert list_notes(db_path=db_file) == "You have no saved notes."

    res1 = save_note("Buy milk and filter coffee", db_path=db_file)
    res2 = save_note("Call Amma at 7 PM", db_path=db_file)
    assert "Saved note #1" in res1
    assert "Saved note #2" in res2

    listing = list_notes(db_path=db_file)
    assert "#2" in listing
    assert "Call Amma at 7 PM" in listing
    assert "#1" in listing
    assert "Buy milk and filter coffee" in listing
