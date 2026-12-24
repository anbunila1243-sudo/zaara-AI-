"""Additional unit tests for time, wikipedia, reminders, and allowlisted apps tools."""

from __future__ import annotations

from unittest.mock import MagicMock

import pytest

from tools import apps, reminders, time_tool, wikipedia


def test_get_time_returns_speech_friendly_string(monkeypatch) -> None:
    """get_time returns a non-empty human-readable IST date and time."""
    monkeypatch.delenv("ZAARA_TIMEZONE", raising=False)
    now_str = time_tool.get_time()
    assert any(period in now_str for period in ("AM", "PM"))
    assert any(
        day in now_str
        for day in (
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
            "Sunday",
        )
    )
    assert "(IST)" in now_str


def test_wikipedia_search_returns_first_three_sentences_and_handles_404(monkeypatch) -> None:
    """wikipedia_search limits summary to 3 sentences and uses timeout=5."""
    captured: dict = {}

    def fake_get(url: str, *, headers: dict, timeout: float):
        captured["url"] = url
        captured["timeout"] = timeout
        resp = MagicMock()
        if "Missing_Topic" in url:
            resp.status_code = 404
            return resp
        resp.status_code = 200
        resp.raise_for_status.return_value = None
        resp.json.return_value = {
            "extract": "One. Two! Three? Four should be trimmed."
        }
        return resp

    monkeypatch.setattr(wikipedia.requests, "get", fake_get)

    res = wikipedia.wikipedia_search("Tamil Nadu")
    assert captured["timeout"] == 5.0
    assert res == "One. Two! Three?"

    missing = wikipedia.wikipedia_search("Missing Topic")
    assert "No Wikipedia summary found" in missing


def test_set_reminder_schedules_timer_and_validates(monkeypatch) -> None:
    """set_reminder starts a daemon Timer and notifies via plyer when triggered."""
    created_timers: list[MagicMock] = []

    class _FakeTimer:
        def __init__(self, interval, fn, args=()):
            self.interval = interval
            self.fn = fn
            self.args = args
            self.daemon = False
            self.started = False
            created_timers.append(self)

        def start(self) -> None:
            self.started = True

    notify_mock = MagicMock()
    monkeypatch.setattr(reminders.threading, "Timer", _FakeTimer)
    monkeypatch.setattr(reminders.notification, "notify", notify_mock)

    confirmation = reminders.set_reminder(2, "Drink water")
    assert "2 minute(s)" in confirmation
    assert len(created_timers) == 1
    assert created_timers[0].interval == 120.0
    assert created_timers[0].daemon is True
    assert created_timers[0].started is True

    # Simulate timer callback firing
    created_timers[0].fn(*created_timers[0].args)
    notify_mock.assert_called_once()

    with pytest.raises(ValueError):
        reminders.set_reminder(0, "Invalid")


def test_open_app_allowlist_and_play_youtube(monkeypatch) -> None:
    """open_app enforces ALLOWED_APPS with shell=False; play_youtube URL-encodes query."""
    popen_mock = MagicMock()
    monkeypatch.setattr(apps.subprocess, "Popen", popen_mock)
    monkeypatch.setattr(apps, "_resolve_command", lambda cmd: list(cmd))

    assert apps.open_app("notepad") == "Opened notepad."
    popen_mock.assert_called_once_with(["notepad.exe"], shell=False)

    with pytest.raises(ValueError, match="not allowlisted"):
        apps.open_app("powershell")

    wb_mock = MagicMock()
    monkeypatch.setattr(apps.webbrowser, "open", wb_mock)
    res = apps.play_youtube("A. R. Rahman Tamil hits")
    assert "Opened YouTube search" in res
    wb_mock.assert_called_once_with(
        "https://www.youtube.com/results?search_query=A.+R.+Rahman+Tamil+hits"
    )
