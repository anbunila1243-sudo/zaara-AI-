"""SQLite persistence helpers for allowlisted dashboard user settings."""

from __future__ import annotations

from datetime import datetime
import logging
from pathlib import Path

from config import ALLOWED_SETTING_KEYS, DB_PATH, DEFAULT_USER_SETTINGS
from storage.db import connect_db

logger = logging.getLogger(__name__)


def get_settings(db_path: Path = DB_PATH) -> dict[str, str]:
    """Return all user settings merged over defaults."""
    result = dict(DEFAULT_USER_SETTINGS)
    with connect_db(db_path) as conn:
        rows = conn.execute("SELECT key, value FROM settings").fetchall()
    for row in rows:
        key = str(row["key"])
        if key in ALLOWED_SETTING_KEYS:
            result[key] = str(row["value"])
    return result


def set_setting(key: str, value: str, db_path: Path = DB_PATH) -> dict[str, str]:
    """Persist an allowlisted setting key and return updated settings."""
    cleaned_key = key.strip()
    if cleaned_key not in ALLOWED_SETTING_KEYS:
        raise ValueError(f"Setting key '{key}' is not allowed.")

    cleaned_value = str(value).strip()
    if cleaned_key == "user_name" and not cleaned_value:
        cleaned_value = DEFAULT_USER_SETTINGS["user_name"]
    elif cleaned_key == "tts_enabled":
        cleaned_value = "true" if cleaned_value.lower() == "true" else "false"
    elif cleaned_key == "countdown_date":
        try:
            datetime.strptime(cleaned_value, "%Y-%m-%d")
        except ValueError as exc:
            raise ValueError("countdown_date must use YYYY-MM-DD format.") from exc

    with connect_db(db_path) as conn:
        conn.execute(
            """
            INSERT INTO settings (key, value)
            VALUES (?, ?)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value
            """,
            (cleaned_key, cleaned_value),
        )
        conn.commit()

    logger.info("Updated setting %s", cleaned_key)
    return get_settings(db_path)
