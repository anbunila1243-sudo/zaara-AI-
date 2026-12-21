"""Unit tests for SQLite dashboard storage (todos, events, settings)."""

from __future__ import annotations

from pathlib import Path
import sqlite3

import pytest

from config import DEFAULT_USER_SETTINGS
from storage.db import init_db
from storage.events import create_event, delete_event, list_events
from storage.settings import get_settings, set_setting
from storage.todos import create_todo, delete_todo, list_todos, update_todo


def test_init_db_preserves_existing_notes_and_memories_tables(tmp_path: Path) -> None:
    """init_db creates dashboard tables without altering existing tables."""
    db_file = tmp_path / "jarvis.db"
    conn = sqlite3.connect(db_file)
    conn.execute("CREATE TABLE notes (id INTEGER PRIMARY KEY, text TEXT, created_at TEXT)")
    conn.execute("INSERT INTO notes (text, created_at) VALUES ('buy milk', '2026-01-01T00:00:00')")
    conn.execute("CREATE TABLE memories (id INTEGER PRIMARY KEY, text TEXT, vec BLOB, created_at TEXT)")
    conn.execute("INSERT INTO memories (text, vec, created_at) VALUES ('Name: Anbu', X'0000803F', '2026-01-01T00:00:00')")
    conn.commit()
    conn.close()

    init_db(db_file)

    assert get_settings(db_file) == DEFAULT_USER_SETTINGS
    conn = sqlite3.connect(db_file)
    try:
        notes = conn.execute("SELECT text FROM notes").fetchall()
        memories = conn.execute("SELECT text FROM memories").fetchall()
    finally:
        conn.close()
    assert notes == [("buy milk",)]
    assert memories == [("Name: Anbu",)]


def test_todos_crud_round_trip(tmp_path: Path) -> None:
    """Create, toggle, edit text, list, and delete todos on a temp DB."""
    db_file = tmp_path / "jarvis.db"

    created = create_todo("Review architecture", db_path=db_file)
    assert created["text"] == "Review architecture"
    assert created["done"] is False

    toggled = update_todo(created["id"], done=True, db_path=db_file)
    assert toggled is not None
    assert toggled["done"] is True

    edited = update_todo(created["id"], text="Review final code", db_path=db_file)
    assert edited is not None
    assert edited["text"] == "Review final code"
    assert edited["done"] is True

    listed = list_todos(db_file)
    assert len(listed) == 1
    assert listed[0]["text"] == "Review final code"

    assert delete_todo(created["id"], db_path=db_file) is True
    assert list_todos(db_file) == []


def test_events_crud_and_ordering(tmp_path: Path) -> None:
    """Create, sort by date/time, and delete local calendar events."""
    db_file = tmp_path / "jarvis.db"

    ev_late = create_event(
        title="Dinner",
        date="2026-12-25",
        time="20:00",
        notes="Family dinner",
        db_path=db_file,
    )
    ev_early = create_event(
        title="Morning standup",
        date="2026-12-20",
        time="09:30",
        db_path=db_file,
    )
    ev_untimed = create_event(
        title="All day note",
        date="2026-12-20",
        time=None,
        db_path=db_file,
    )

    items = list_events(db_file)
    assert [item["title"] for item in items] == [
        "Morning standup",
        "All day note",
        "Dinner",
    ]

    assert delete_event(ev_early["id"], db_path=db_file) is True
    assert delete_event(ev_late["id"], db_path=db_file) is True
    assert delete_event(ev_untimed["id"], db_path=db_file) is True
    assert list_events(db_file) == []


def test_settings_validation(tmp_path: Path) -> None:
    """Allowlisted settings persist; unknown keys or bad dates fail."""
    db_file = tmp_path / "jarvis.db"

    updated = set_setting("user_name", "Kavya", db_path=db_file)
    assert updated["user_name"] == "Kavya"

    updated = set_setting("tts_enabled", "true", db_path=db_file)
    assert updated["tts_enabled"] == "true"

    with pytest.raises(ValueError):
        set_setting("unknown_key", "abc", db_path=db_file)

    with pytest.raises(ValueError):
        set_setting("countdown_date", "not-a-date", db_path=db_file)
