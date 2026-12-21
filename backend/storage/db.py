"""SQLite connection, schema initialization, and shared database helpers."""

from __future__ import annotations

from datetime import datetime
import logging
from pathlib import Path
import sqlite3

from config import DB_PATH, DEFAULT_USER_SETTINGS

logger = logging.getLogger(__name__)


def utc_or_local_timestamp() -> str:
    """Return an ISO-8601 timestamp string at second precision."""
    return datetime.now().isoformat(timespec="seconds")


def connect_db(db_path: Path = DB_PATH) -> sqlite3.Connection:
    """Open SQLite connection with Row factory and ensure dashboard tables exist."""
    target = Path(db_path)
    target.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(target)
    conn.row_factory = sqlite3.Row
    ensure_tables(conn)
    return conn


def ensure_tables(conn: sqlite3.Connection) -> None:
    """Create todos, events, and settings tables if missing and seed defaults."""
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS todos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            text TEXT NOT NULL,
            done INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            date TEXT NOT NULL,
            time TEXT,
            notes TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        )
        """
    )
    for key, value in DEFAULT_USER_SETTINGS.items():
        conn.execute(
            "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)",
            (key, value),
        )
    conn.commit()


def init_db(db_path: Path = DB_PATH) -> Path:
    """Initialize SQLite schema and default settings on startup."""
    target = Path(db_path)
    with connect_db(target):
        pass
    logger.info("Initialized SQLite dashboard storage at %s", target)
    return target
