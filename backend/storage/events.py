"""SQLite CRUD helpers for local calendar events."""

from __future__ import annotations

from datetime import datetime
import logging
from pathlib import Path
from typing import Any

from config import DB_PATH
from storage.db import connect_db, utc_or_local_timestamp

logger = logging.getLogger(__name__)


def _row_to_event(row: Any) -> dict[str, Any]:
    return {
        "id": int(row["id"]),
        "title": str(row["title"]),
        "date": str(row["date"]),
        "time": row["time"] if row["time"] else None,
        "notes": str(row["notes"] or ""),
        "created_at": str(row["created_at"]),
    }


def _validate_date(date_str: str) -> str:
    cleaned = date_str.strip()
    try:
        datetime.strptime(cleaned, "%Y-%m-%d")
    except ValueError as exc:
        raise ValueError("Date must use YYYY-MM-DD format.") from exc
    return cleaned


def _validate_time(time_str: str | None) -> str | None:
    if time_str is None:
        return None
    cleaned = time_str.strip()
    if not cleaned:
        return None
    try:
        datetime.strptime(cleaned, "%H:%M")
    except ValueError as exc:
        raise ValueError("Time must use HH:MM 24-hour format.") from exc
    return cleaned


def list_events(db_path: Path = DB_PATH) -> list[dict[str, Any]]:
    """Return local events ordered by date and optional time."""
    with connect_db(db_path) as conn:
        rows = conn.execute(
            """
            SELECT id, title, date, time, notes, created_at
            FROM events
            ORDER BY date ASC, COALESCE(time, '99:99') ASC, id ASC
            """
        ).fetchall()
    return [_row_to_event(row) for row in rows]


def create_event(
    *,
    title: str,
    date: str,
    time: str | None = None,
    notes: str = "",
    db_path: Path = DB_PATH,
) -> dict[str, Any]:
    """Create a local calendar event and return the stored row."""
    cleaned_title = title.strip()
    if not cleaned_title:
        raise ValueError("Event title cannot be empty.")

    validated_date = _validate_date(date)
    validated_time = _validate_time(time)
    cleaned_notes = notes.strip()
    created_at = utc_or_local_timestamp()

    with connect_db(db_path) as conn:
        cursor = conn.execute(
            """
            INSERT INTO events (title, date, time, notes, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (cleaned_title, validated_date, validated_time, cleaned_notes, created_at),
        )
        event_id = cursor.lastrowid
        conn.commit()
        row = conn.execute(
            "SELECT id, title, date, time, notes, created_at FROM events WHERE id = ?",
            (event_id,),
        ).fetchone()

    logger.info("Created calendar event #%s", event_id)
    return _row_to_event(row)


def delete_event(event_id: int, db_path: Path = DB_PATH) -> bool:
    """Delete a calendar event by ID; return True if removed."""
    with connect_db(db_path) as conn:
        cursor = conn.execute("DELETE FROM events WHERE id = ?", (event_id,))
        conn.commit()
        deleted = cursor.rowcount > 0

    if deleted:
        logger.info("Deleted calendar event #%s", event_id)
    return deleted
