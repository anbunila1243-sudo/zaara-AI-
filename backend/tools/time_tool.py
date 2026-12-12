"""Time and date tool for Jarvis."""

from __future__ import annotations

from datetime import datetime
import logging

from tools.registry import tool

logger = logging.getLogger(__name__)


@tool(
    name="get_time",
    description="Get the current local date and time formatted for speech.",
    params={},
)
def get_time() -> str:
    """Return the current local date and time in a speech-friendly format."""
    now = datetime.now()
    hour = now.strftime("%I").lstrip("0") or "12"
    formatted = f"{now.strftime('%A, %B')} {now.day}, {now.year} at {hour}:{now.strftime('%M %p')}"
    logger.debug("get_time -> %s", formatted)
    return formatted
