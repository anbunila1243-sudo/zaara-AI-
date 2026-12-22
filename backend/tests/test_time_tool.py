"""Tests for timezone-aware get_time tool."""

from __future__ import annotations

from datetime import datetime, timezone

from tools import time_tool


def _freeze_utc(monkeypatch, dt_utc: datetime) -> None:
    """Freeze time_tool.datetime.now(tz) to return dt_utc converted to tz."""

    class _FrozenDateTime(datetime):
        @classmethod
        def now(cls, tz=None):
            return dt_utc.astimezone(tz) if tz is not None else dt_utc

    monkeypatch.setattr(time_tool, "datetime", _FrozenDateTime)


def test_get_time_defaults_to_asia_kolkata_and_formats_ist(monkeypatch) -> None:
    """get_time converts frozen UTC time (5:53 AM) to Asia/Kolkata (11:23 AM IST)."""
    monkeypatch.delenv("ZAARA_TIMEZONE", raising=False)
    _freeze_utc(monkeypatch, datetime(2026, 12, 22, 5, 53, tzinfo=timezone.utc))

    assert time_tool.get_time() == "11:23 AM on Tuesday, December 22, 2026 (IST)"


def test_get_time_respects_zaara_timezone_env(monkeypatch) -> None:
    """ZAARA_TIMEZONE overrides the target timezone used by get_time."""
    monkeypatch.setenv("ZAARA_TIMEZONE", "UTC")
    _freeze_utc(monkeypatch, datetime(2026, 12, 22, 5, 53, tzinfo=timezone.utc))

    assert time_tool.get_time() == "5:53 AM on Tuesday, December 22, 2026 (UTC)"
