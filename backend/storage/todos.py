"""SQLite CRUD helpers for todos."""

from __future__ import annotations

import logging
from pathlib import Path
from typing import Any

from config import DB_PATH
from storage.db import connect_db, utc_or_local_timestamp

logger = logging.getLogger(__name__)


def _row_to_todo(row: Any) -> dict[str, Any]:
    return {
        "id": int(row["id"]),
        "text": str(row["text"]),
        "done": bool(row["done"]),
        "created_at": str(row["created_at"]),
    }


def list_todos(db_path: Path = DB_PATH) -> list[dict[str, Any]]:
    """Return all todos ordered newest-first."""
    with connect_db(db_path) as conn:
        rows = conn.execute(
            "SELECT id, text, done, created_at FROM todos ORDER BY id DESC"
        ).fetchall()
    return [_row_to_todo(row) for row in rows]


def create_todo(text: str, db_path: Path = DB_PATH) -> dict[str, Any]:
    """Insert a new todo item and return the created record."""
    cleaned = text.strip()
    if not cleaned:
        raise ValueError("Todo text cannot be empty.")

    created_at = utc_or_local_timestamp()
    with connect_db(db_path) as conn:
        cursor = conn.execute(
            "INSERT INTO todos (text, done, created_at) VALUES (?, 0, ?)",
            (cleaned, created_at),
        )
        todo_id = cursor.lastrowid
        conn.commit()
        row = conn.execute(
            "SELECT id, text, done, created_at FROM todos WHERE id = ?",
            (todo_id,),
        ).fetchone()

    logger.info("Created todo #%s", todo_id)
    return _row_to_todo(row)


def update_todo(
    todo_id: int,
    *,
    done: bool | None = None,
    text: str | None = None,
    db_path: Path = DB_PATH,
) -> dict[str, Any] | None:
    """Update done status and/or text for a todo; return None if not found."""
    if done is None and text is None:
        raise ValueError("At least one of 'done' or 'text' must be provided.")

    updates: list[str] = []
    params: list[Any] = []
    if text is not None:
        cleaned = text.strip()
        if not cleaned:
            raise ValueError("Todo text cannot be empty.")
        updates.append("text = ?")
        params.append(cleaned)
    if done is not None:
        updates.append("done = ?")
        params.append(1 if done else 0)

    params.append(todo_id)
    with connect_db(db_path) as conn:
        cursor = conn.execute(
            f"UPDATE todos SET {', '.join(updates)} WHERE id = ?",
            params,
        )
        conn.commit()
        if cursor.rowcount == 0:
            return None
        row = conn.execute(
            "SELECT id, text, done, created_at FROM todos WHERE id = ?",
            (todo_id,),
        ).fetchone()

    logger.info("Updated todo #%s", todo_id)
    return _row_to_todo(row)


def delete_todo(todo_id: int, db_path: Path = DB_PATH) -> bool:
    """Delete a todo by ID; return True if a row was removed."""
    with connect_db(db_path) as conn:
        cursor = conn.execute("DELETE FROM todos WHERE id = ?", (todo_id,))
        conn.commit()
        deleted = cursor.rowcount > 0

    if deleted:
        logger.info("Deleted todo #%s", todo_id)
    return deleted
