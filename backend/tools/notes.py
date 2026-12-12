"""SQLite-backed personal notes tools."""

from __future__ import annotations

from datetime import datetime, timezone
import logging
from pathlib import Path
import sqlite3

from config import DB_PATH, NOTES_LIST_LIMIT
from tools.registry import tool

logger = logging.getLogger(__name__)

_DEFAULT_DB_PATH: Path = DB_PATH


def set_notes_db_path(db_path: Path) -> None:
    """Configure the default SQLite path used by note tools."""
    global _DEFAULT_DB_PATH
    _DEFAULT_DB_PATH = Path(db_path)


def _connect(db_path: Path | None = None) -> sqlite3.Connection:
    """Open SQLite connection and ensure the notes table exists."""
    target = Path(db_path) if db_path is not None else _DEFAULT_DB_PATH
    target.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(target)
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS notes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            text TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
        """
    )
    conn.commit()
    return conn


@tool(
    name="save_note",
    description="Save a short text note to Jarvis's SQLite notes database.",
    params={
        "text": {
            "type": "string",
            "description": "Content of the note to save.",
            "required": True,
        }
    },
)
def save_note(text: str, db_path: Path | None = None) -> str:
    """Save a note into SQLite and return a confirmation string."""
    cleaned = text.strip()
    if not cleaned:
        raise ValueError("Note text cannot be empty.")

    created_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with _connect(db_path) as conn:
        cursor = conn.execute(
            "INSERT INTO notes (text, created_at) VALUES (?, ?)",
            (cleaned, created_at),
        )
        note_id = cursor.lastrowid
        conn.commit()

    logger.info("Saved note #%s", note_id)
    return f"Saved note #{note_id}: {cleaned}"


@tool(
    name="list_notes",
    description="List recently saved notes from Jarvis's SQLite notes database.",
    params={},
)
def list_notes(db_path: Path | None = None) -> str:
    """Return saved notes ordered newest-first."""
    with _connect(db_path) as conn:
        rows = conn.execute(
            "SELECT id, text, created_at FROM notes ORDER BY id DESC LIMIT ?",
            (NOTES_LIST_LIMIT,),
        ).fetchall()

    if not rows:
        return "You have no saved notes."

    lines = [f"#{row[0]} ({row[2]}): {row[1]}" for row in rows]
    logger.debug("Listed %d note(s)", len(rows))
    return "\n".join(lines)
