"""Tests for Phase 5 FastAPI REST API endpoints."""

from __future__ import annotations

from pathlib import Path
from types import SimpleNamespace

from fastapi.testclient import TestClient
import requests

from api import routes
import config
from config import ALLOWED_URLS, Settings
from security import SlidingWindowRateLimiter
from server import create_app


def _make_client(tmp_path: Path) -> TestClient:
    app = create_app(
        settings=Settings(db_path=tmp_path / "jarvis.db", groq_api_key="test-key"),
        brain_factory=lambda **_: None,
    )
    return TestClient(app)


def test_system_endpoint_returns_expected_keys_and_battery(monkeypatch, tmp_path: Path) -> None:
    """GET /api/system reads psutil telemetry cleanly and uses interval=None."""
    seen_intervals: list[float | None] = []

    def fake_cpu_percent(interval=None):
        seen_intervals.append(interval)
        return 34.5

    monkeypatch.setattr(routes.psutil, "cpu_percent", fake_cpu_percent)
    monkeypatch.setattr(
        routes.psutil, "virtual_memory", lambda: SimpleNamespace(percent=61.2)
    )
    monkeypatch.setattr(
        routes.psutil, "disk_usage", lambda _path: SimpleNamespace(percent=48.9)
    )
    monkeypatch.setattr(
        routes.psutil,
        "sensors_battery",
        lambda: SimpleNamespace(percent=82.0, power_plugged=True),
    )

    client = _make_client(tmp_path)
    resp = client.get("/api/system")
    assert resp.status_code == 200
    assert seen_intervals == [None]
    assert resp.json() == {
        "cpu_percent": 34.5,
        "ram_percent": 61.2,
        "disk_percent": 48.9,
        "battery": {"percent": 82.0, "charging": True},
    }


def test_system_endpoint_battery_null_when_absent(monkeypatch, tmp_path: Path) -> None:
    """GET /api/system returns battery: null when psutil sensors_battery returns None."""
    monkeypatch.setattr(routes.psutil, "cpu_percent", lambda interval=None: 12.0)
    monkeypatch.setattr(
        routes.psutil, "virtual_memory", lambda: SimpleNamespace(percent=40.0)
    )
    monkeypatch.setattr(
        routes.psutil, "disk_usage", lambda _path: SimpleNamespace(percent=30.0)
    )
    monkeypatch.setattr(routes.psutil, "sensors_battery", lambda: None)

    client = _make_client(tmp_path)
    resp = client.get("/api/system")
    assert resp.status_code == 200
    assert resp.json()["battery"] is None


def test_news_parses_sample_rss_and_caps_at_five(monkeypatch, tmp_path: Path) -> None:
    """GET /api/news parses RSS XML items with timeout=5 and returns the first 5."""
    rss_xml = """<?xml version="1.0" encoding="UTF-8" ?>
    <rss version="2.0"><channel><title>The Hindu</title>
    """ + "".join(
        f"""
        <item>
          <title>Headline {i}</title>
          <link>https://www.thehindu.com/story-{i}</link>
          <pubDate>Sun, 20 Dec 2026 08:0{i}:00 +0530</pubDate>
        </item>
        """
        for i in range(1, 8)
    ) + "</channel></rss>"

    seen_timeouts: list[float] = []

    def fake_get(url: str, *, timeout: float):
        seen_timeouts.append(timeout)
        resp = SimpleNamespace(
            text=rss_xml,
            raise_for_status=lambda: None,
        )
        return resp

    monkeypatch.setattr(routes.requests, "get", fake_get)

    client = _make_client(tmp_path)
    resp = client.get("/api/news")
    assert resp.status_code == 200
    data = resp.json()
    assert seen_timeouts == [5.0]
    assert len(data["items"]) == 5
    assert data["items"][0] == {
        "title": "Headline 1",
        "link": "https://www.thehindu.com/story-1",
        "published": "Sun, 20 Dec 2026 08:01:00 +0530",
    }

    # Cached response avoids hitting requests.get a second time within 10 minutes.
    resp_cached = client.get("/api/news")
    assert resp_cached.status_code == 200
    assert len(seen_timeouts) == 1


def test_news_failure_returns_error_without_500(monkeypatch, tmp_path: Path) -> None:
    """GET /api/news degrades gracefully on upstream network failure."""
    def failing_get(url: str, *, timeout: float):
        raise requests.RequestException("network down")

    monkeypatch.setattr(routes.requests, "get", failing_get)

    client = _make_client(tmp_path)
    resp = client.get("/api/news")
    assert resp.status_code == 200
    assert resp.json() == {"items": [], "error": "unavailable"}


def test_weather_failure_returns_unavailable(monkeypatch, tmp_path: Path) -> None:
    """GET /api/weather returns error marker when fetch fails."""
    monkeypatch.setattr(
        routes,
        "fetch_weather_data",
        lambda _city: (_ for _ in ()).throw(requests.Timeout("timed out")),
    )

    client = _make_client(tmp_path)
    resp = client.get("/api/weather")
    assert resp.status_code == 200
    assert resp.json() == {"error": "unavailable"}


def test_todos_api_round_trip(tmp_path: Path) -> None:
    """POST, GET, PATCH, DELETE /api/todos round trip against temp DB."""
    client = _make_client(tmp_path)

    create_resp = client.post("/api/todos", json={"text": "Finish dashboard"})
    assert create_resp.status_code == 201
    todo = create_resp.json()
    assert todo["text"] == "Finish dashboard"
    assert todo["done"] is False

    list_resp = client.get("/api/todos")
    assert list_resp.status_code == 200
    assert len(list_resp.json()["items"]) == 1

    patch_resp = client.patch(
        f"/api/todos/{todo['id']}",
        json={"done": True, "text": "Dashboard done"},
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["done"] is True
    assert patch_resp.json()["text"] == "Dashboard done"

    del_resp = client.delete(f"/api/todos/{todo['id']}")
    assert del_resp.status_code == 200
    assert client.get("/api/todos").json()["items"] == []


def test_events_api_round_trip(tmp_path: Path) -> None:
    """POST, GET, DELETE /api/events round trip against temp DB."""
    client = _make_client(tmp_path)

    resp1 = client.post(
        "/api/events",
        json={"title": "Demo", "date": "2026-12-24", "time": "14:00", "notes": "Prep"},
    )
    assert resp1.status_code == 201
    event_id = resp1.json()["id"]

    listed = client.get("/api/events")
    assert listed.status_code == 200
    assert len(listed.json()["items"]) == 1
    assert listed.json()["items"][0]["title"] == "Demo"

    del_resp = client.delete(f"/api/events/{event_id}")
    assert del_resp.status_code == 200
    assert client.get("/api/events").json()["items"] == []


def test_settings_api_valid_and_invalid_keys(tmp_path: Path) -> None:
    """PUT /api/settings persists valid keys and returns 400 on unknown keys."""
    client = _make_client(tmp_path)

    initial = client.get("/api/settings")
    assert initial.status_code == 200
    assert initial.json()["settings"]["user_name"] == "Anbu"

    ok_resp = client.put("/api/settings", json={"key": "user_name", "value": "Anbu Nila"})
    assert ok_resp.status_code == 200
    assert ok_resp.json()["settings"]["user_name"] == "Anbu Nila"

    bad_resp = client.put("/api/settings", json={"key": "hacked", "value": "1"})
    assert bad_resp.status_code == 400


def test_open_url_api_allows_known_targets_and_blocks_raw_urls(
    monkeypatch,
    tmp_path: Path,
) -> None:
    """POST /api/open-url opens fixed HTTPS URLs only and rejects raw URLs."""
    opened_urls: list[str] = []
    monkeypatch.setattr(routes.webbrowser, "open", lambda url: opened_urls.append(url) or True)

    client = _make_client(tmp_path)

    ok_resp = client.post("/api/open-url", json={"target": "youtube_music"})
    assert ok_resp.status_code == 200
    assert ok_resp.json()["url"] == ALLOWED_URLS["youtube_music"]
    assert opened_urls == [ALLOWED_URLS["youtube_music"]]

    evil_resp = client.post("/api/open-url", json={"target": "http://evil"})
    assert evil_resp.status_code == 400
    assert opened_urls == [ALLOWED_URLS["youtube_music"]]


def test_open_app_api_rejects_unlisted_app(tmp_path: Path) -> None:
    """POST /api/open-app rejects non-allowlisted executable names."""
    client = _make_client(tmp_path)
    resp = client.post("/api/open-app", json={"name": "powershell"})
    assert resp.status_code == 400


def test_cors_allows_local_vite_origin_only(tmp_path: Path) -> None:
    """CORS allows localhost/127.0.0.1:5173 and denies arbitrary external origins."""
    client = _make_client(tmp_path)

    allowed = client.get("/health", headers={"Origin": "http://localhost:5173"})
    assert allowed.status_code == 200
    assert allowed.headers.get("access-control-allow-origin") == "http://localhost:5173"

    blocked = client.get("/health", headers={"Origin": "http://evil.example"})
    assert "access-control-allow-origin" not in blocked.headers


def test_tts_api_selects_voice_rates_caches_and_validates_length(
    monkeypatch,
    tmp_path: Path,
) -> None:
    """POST /api/tts chooses Tamil/English voices at rate -5% and pitch +0Hz, caches max 50, limits 1000 chars."""
    calls: list[tuple[str, str, str, str]] = []

    class FakeCommunicate:
        def __init__(
            self,
            text: str,
            voice: str,
            *,
            rate: str = "+0%",
            pitch: str = "+0Hz",
        ) -> None:
            calls.append((text, voice, rate, pitch))
            self._voice = voice

        async def stream(self):
            yield {"type": "audio", "data": f"mp3:{self._voice}".encode("utf-8")}

    monkeypatch.setattr(routes.edge_tts, "Communicate", FakeCommunicate)

    client = _make_client(tmp_path)
    monkeypatch.setattr(client.app.state, "rate_limiter", SlidingWindowRateLimiter())

    en_resp = client.post("/api/tts", json={"text": "Hello Jarvis"})
    assert en_resp.status_code == 200
    assert en_resp.headers["content-type"].startswith("audio/mpeg")
    assert en_resp.headers["cache-control"] == "no-store"
    assert en_resp.content == b"mp3:en-US-AriaNeural"

    # Cached response should not invoke edge_tts again for identical text+voice.
    en_cached = client.post("/api/tts", json={"text": "Hello Jarvis"})
    assert en_cached.status_code == 200
    assert en_cached.headers["cache-control"] == "no-store"
    assert en_cached.content == b"mp3:en-US-AriaNeural"
    assert len(calls) == 1

    ta_resp = client.post("/api/tts", json={"text": "வணக்கம் அன்பு"})
    assert ta_resp.status_code == 200
    assert ta_resp.headers["cache-control"] == "no-store"
    assert ta_resp.content == b"mp3:ta-IN-PallaviNeural"
    assert calls == [
        ("Hello Jarvis", "en-US-AriaNeural", "-5%", "+0Hz"),
        ("வணக்கம் அன்பு", "ta-IN-PallaviNeural", "-5%", "+0Hz"),
    ]

    empty_resp = client.post("/api/tts", json={"text": "   "})
    assert empty_resp.status_code == 400

    too_long = client.post("/api/tts", json={"text": "a" * 1001})
    assert too_long.status_code == 400

    # Reset rate limiter buckets between cache-capacity batches (55 requests > 30/min limit).
    for idx in range(55):
        if idx % 25 == 0:
            client.app.state.rate_limiter._buckets.clear()
        resp = client.post("/api/tts", json={"text": f"Phrase {idx}"})
        assert resp.status_code == 200
    assert len(client.app.state.tts_cache) == 50


def test_lan_host_and_cors_from_env(monkeypatch, tmp_path: Path) -> None:
    """JARVIS_LAN=1 switches host to 0.0.0.0 and enables LAN/JARVIS_CORS_ORIGINS."""
    empty_env = tmp_path / ".env"
    empty_env.write_text("", encoding="utf-8")

    monkeypatch.delenv("JARVIS_LAN", raising=False)
    monkeypatch.delenv("JARVIS_CORS_ORIGINS", raising=False)
    monkeypatch.setattr(config, "_detect_lan_ip", lambda: "192.168.1.42")

    default_settings = Settings.from_env(env_file=empty_env)
    assert default_settings.host == "127.0.0.1"
    assert default_settings.cors_origins == (
        "http://127.0.0.1:5173",
        "http://localhost:5173",
    )

    monkeypatch.setenv("JARVIS_LAN", "1")
    monkeypatch.setenv(
        "JARVIS_CORS_ORIGINS",
        "http://192.168.1.99:5173/, http://10.0.0.8:5173",
    )

    loaded = Settings.from_env(env_file=empty_env)
    lan_settings = Settings(
        db_path=tmp_path / "lan.db",
        groq_api_key="test-key",
        host=loaded.host,
        cors_origins=loaded.cors_origins,
    )
    assert lan_settings.host == "0.0.0.0"

    app = create_app(settings=lan_settings, brain_factory=lambda **_: None)
    client = TestClient(app)

    for origin in (
        "http://192.168.1.42:5173",
        "http://192.168.1.99:5173",
        "http://10.0.0.8:5173",
    ):
        resp = client.get("/health", headers={"Origin": origin})
        assert resp.status_code == 200
        assert resp.headers.get("access-control-allow-origin") == origin

    blocked = client.get("/health", headers={"Origin": "http://evil.example"})
    assert "access-control-allow-origin" not in blocked.headers
