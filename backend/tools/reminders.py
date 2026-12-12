"""Reminder scheduling tool using threading.Timer and plyer desktop notifications."""

from __future__ import annotations

import logging
import threading

from plyer import notification

from config import REMINDER_MAX_MINUTES
from tools.registry import tool

logger = logging.getLogger(__name__)

_ACTIVE_TIMERS: list[threading.Timer] = []


def _fire_reminder(message: str) -> None:
    """Log reminder trigger and attempt a desktop notification."""
    logger.info("Reminder fired: %s", message)
    try:
        notification.notify(
            title="Jarvis Reminder",
            message=message,
            app_name="Jarvis",
            timeout=10,
        )
    except Exception:  # noqa: BLE001 - notification backend must not crash timer thread
        logger.exception("Failed to send desktop notification for reminder: %s", message)


@tool(
    name="set_reminder",
    description="Set a timed reminder that fires a desktop notification after N minutes.",
    params={
        "minutes": {
            "type": "number",
            "description": "Minutes from now until the reminder fires (must be > 0).",
            "required": True,
        },
        "message": {
            "type": "string",
            "description": "Reminder message to display when the timer fires.",
            "required": True,
        },
    },
)
def set_reminder(minutes: float, message: str) -> str:
    """Schedule a daemon threading.Timer reminder and return confirmation immediately."""
    cleaned = message.strip()
    if not cleaned:
        raise ValueError("Reminder message cannot be empty.")
    if minutes <= 0 or minutes > REMINDER_MAX_MINUTES:
        raise ValueError(
            f"Reminder minutes must be between 0 and {int(REMINDER_MAX_MINUTES)}."
        )

    delay_seconds = float(minutes) * 60.0
    timer = threading.Timer(delay_seconds, _fire_reminder, args=(cleaned,))
    timer.daemon = True
    timer.start()
    _ACTIVE_TIMERS.append(timer)
    logger.info("Scheduled reminder in %.2f minute(s): %s", minutes, cleaned)
    return f"Reminder set for {minutes:g} minute(s): {cleaned}"
