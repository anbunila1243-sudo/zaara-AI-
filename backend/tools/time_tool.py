"""Time and date tool for Jarvis."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone, tzinfo
import logging
import os
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from tools.registry import tool

logger = logging.getLogger(__name__)

DEFAULT_TIMEZONE = "Asia/Kolkata"
_IST_FALLBACK = timezone(timedelta(hours=5, minutes=30), name="IST")


def _get_timezone() -> tuple[tzinfo, str]:
    """Resolve configured ZAARA_TIMEZONE (defaulting to Asia/Kolkata)."""
    tz_name = os.getenv("ZAARA_TIMEZONE", DEFAULT_TIMEZONE).strip() or DEFAULT_TIMEZONE
    try:
        return ZoneInfo(tz_name), tz_name
    except ZoneInfoNotFoundError:
        if tz_name.upper() == "UTC":
            return timezone.utc, "UTC"
        if tz_name in ("Asia/Kolkata", "Asia/Calcutta"):
            logger.warning(
                "IANA tzdata unavailable for %s; falling back to fixed IST (+05:30).",
                tz_name,
            )
            return _IST_FALLBACK, "IST"

        logger.warning(
            "Unknown ZAARA_TIMEZONE=%r; falling back to %s.",
            tz_name,
            DEFAULT_TIMEZONE,
        )
        try:
            return ZoneInfo(DEFAULT_TIMEZONE), DEFAULT_TIMEZONE
        except ZoneInfoNotFoundError:
            return _IST_FALLBACK, "IST"


@tool(
    name="get_time",
    description="Get the current local date and time formatted for speech.",
    params={},
)
def get_time() -> str:
    """Return the current date and time in the configured timezone formatted for speech."""
    tz, fallback_label = _get_timezone()
    now = datetime.now(tz)
    hour = now.strftime("%I").lstrip("0") or "12"
    tz_label = now.tzname() or fallback_label
    formatted = (
        f"{hour}:{now.strftime('%M %p')} on "
        f"{now.strftime('%A, %B')} {now.day}, {now.year} ({tz_label})"
    )
    logger.debug("get_time -> %s", formatted)
    return formatted
