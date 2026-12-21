"""Tests for public deployment authentication, rate limits, CORS, and restrictions."""

from __future__ import annotations

from pathlib import Path
from types import SimpleNamespace

from fastapi.testclient import TestClient
import pytest
from starlette.websockets import WebSocketDisconnect

from api import routes
import config
from config import Settings
from security import PublicToolRegistry
from server import create_app
from tools.registry import ToolRegistry, tool


def _public_settings(
    tmp_path: Path,
    *,
    access_token: str = "top-secret-token",
    groq_api_key: str = "test-groq-key",
    cors_origins: tuple[str, ...] = (),
) -> Settings:
    return Settings(
        db_path=tmp_path / "public.db",
        public_mode=True,
        access_token=access_token,
        groq_api_key=groq_api_key,
        cors_origins=cors_origins,
    )


def test_public_startup_requires_groq_key_and_access_token(tmp_path: Path) -> None:
    """ZAARA_PUBLIC=1 refuses startup when GROQ_API_KEY or ZAARA_ACCESS_TOKEN is missing."""
    with pytest.raises(RuntimeError, match="GROQ_API_KEY"):
        create_app(
            settings=_public_settings(tmp_path, groq_api_key=""),
            brain_factory=lambda **_: None,
        )

    with pytest.raises(RuntimeError, match="ZAARA_ACCESS_TOKEN"):
        create_app(
            settings=_public_settings(tmp_path, access_token=""),
            brain_factory=lambda **_: None,
        )


def test_api_token_auth_and_public_health(tmp_path: Path) -> None:
    """Missing/wrong Bearer token returns 401, valid token returns 200, /health stays public."""
    app = create_app(
        settings=_public_settings(tmp_path),
        brain_factory=lambda **_: None,
    )
    client = TestClient(app)

    health = client.get("/health")
    assert health.status_code == 200
    assert health.json() == {"status": "ok"}

    missing = client.get("/api/settings")
    assert missing.status_code == 401

    wrong = client.get(
        "/api/settings",
        headers={"Authorization": "Bearer wrong-token"},
    )
    assert wrong.status_code == 401

    ok = client.get(
        "/api/settings",
        headers={"Authorization": "Bearer top-secret-token"},
    )
    assert ok.status_code == 200
    assert ok.json()["allowed_apps"] == []
    assert ok.json()["allowed_urls"] == {}


def test_websocket_token_auth_rejects_with_1008_and_accepts_valid_token(
    tmp_path: Path,
) -> None:
    """WebSocket checks ?token before accept, closing with 1008 when invalid."""

    class _StubBrain:
        def run_turn(self, _history):
            return "Hello from public Zaara"

    app = create_app(
        settings=_public_settings(tmp_path),
        brain_factory=lambda **_: _StubBrain(),
    )
    client = TestClient(app)

    with pytest.raises(WebSocketDisconnect) as missing_exc:
        with client.websocket_connect("/ws"):
            pass
    assert missing_exc.value.code == 1008

    with pytest.raises(WebSocketDisconnect) as wrong_exc:
        with client.websocket_connect("/ws?token=bad"):
            pass
    assert wrong_exc.value.code == 1008

    with client.websocket_connect("/ws?token=top-secret-token") as ws:
        ws.send_json({"type": "user_text", "text": "hi"})
        assert ws.receive_json() == {"type": "state", "value": "thinking"}
        assert ws.receive_json() == {"type": "reply", "text": "Hello from public Zaara"}
        assert ws.receive_json() == {"type": "state", "value": "idle"}


def test_public_disables_open_app_open_url_and_system_telemetry(tmp_path: Path) -> None:
    """Local-only routes return 403 or null metrics with a note when ZAARA_PUBLIC=1."""
    app = create_app(
        settings=_public_settings(tmp_path),
        brain_factory=lambda **_: None,
    )
    client = TestClient(app)
    headers = {"Authorization": "Bearer top-secret-token"}

    app_resp = client.post("/api/open-app", json={"name": "calc"}, headers=headers)
    assert app_resp.status_code == 403
    assert app_resp.json() == {"error": "not available on public server"}

    url_resp = client.post("/api/open-url", json={"target": "google"}, headers=headers)
    assert url_resp.status_code == 403
    assert url_resp.json() == {"error": "not available on public server"}

    sys_resp = client.get("/api/system", headers=headers)
    assert sys_resp.status_code == 200
    assert sys_resp.json() == {
        "cpu_percent": None,
        "ram_percent": None,
        "disk_percent": None,
        "battery": None,
        "note": "not available on public server",
    }


def test_public_tool_registry_blocks_desktop_tools() -> None:
    """PublicToolRegistry removes desktop tools from schemas and blocks dispatch."""
    base = ToolRegistry()

    @tool(name="get_time", description="Time", params={}, registry=base)
    def get_time() -> str:
        return "12:00 PM"

    @tool(name="open_app", description="Open app", params={}, registry=base)
    def open_app() -> str:
        raise AssertionError("open_app must not execute in public mode")

    @tool(name="play_youtube", description="YouTube", params={}, registry=base)
    def play_youtube() -> str:
        raise AssertionError("play_youtube must not execute in public mode")

    @tool(name="set_reminder", description="Reminder", params={}, registry=base)
    def set_reminder() -> str:
        raise AssertionError("set_reminder must not execute in public mode")

    pub = PublicToolRegistry(base)
    assert pub.list_tools() == ["get_time"]
    assert [s["function"]["name"] for s in pub.get_schemas()] == ["get_time"]
    assert pub.dispatch("get_time") == "12:00 PM"
    for blocked_name in ("open_app", "play_youtube", "set_reminder"):
        assert "not available on public server" in pub.dispatch(blocked_name)


def test_rate_limiting_on_tts_and_websocket(monkeypatch, tmp_path: Path) -> None:
    """/api/tts and /ws enforce 30 requests per minute per client IP."""

    class _FakeCommunicate:
        def __init__(self, text: str, voice: str, *, rate: str = "+0%", pitch: str = "+0Hz"):
            pass

        async def stream(self):
            yield {"type": "audio", "data": b"mp3"}

    monkeypatch.setattr(routes.edge_tts, "Communicate", _FakeCommunicate)

    class _StubBrain:
        def run_turn(self, _history):
            return "ok"

    app = create_app(
        settings=_public_settings(tmp_path),
        brain_factory=lambda **_: _StubBrain(),
    )
    client = TestClient(app)
    headers = {"Authorization": "Bearer top-secret-token"}

    for _ in range(30):
        ok = client.post("/api/tts", json={"text": "hello"}, headers=headers)
        assert ok.status_code == 200
    limited = client.post("/api/tts", json={"text": "hello"}, headers=headers)
    assert limited.status_code == 429

    with client.websocket_connect("/ws?token=top-secret-token") as ws:
        for idx in range(30):
            ws.send_json({"type": "user_text", "text": f"msg {idx}"})
            assert ws.receive_json()["type"] == "state"
            assert ws.receive_json()["type"] == "reply"
            assert ws.receive_json()["type"] == "state"

        ws.send_json({"type": "user_text", "text": "msg 31"})
        err_evt = ws.receive_json()
        assert err_evt["type"] == "error"
        assert "Rate limit" in err_evt["message"]


def test_public_cors_reads_zaara_cors_origins_and_blocks_wildcard(
    monkeypatch,
    tmp_path: Path,
) -> None:
    """Public CORS defaults empty, parses ZAARA_CORS_ORIGINS, and ignores '*'."""
    empty_env = tmp_path / ".env"
    empty_env.write_text("", encoding="utf-8")

    monkeypatch.setenv("ZAARA_PUBLIC", "1")
    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    monkeypatch.setenv("ZAARA_ACCESS_TOKEN", "secret-token")
    monkeypatch.delenv("ZAARA_CORS_ORIGINS", raising=False)

    assert Settings.from_env(env_file=empty_env).cors_origins == ()

    monkeypatch.setenv(
        "ZAARA_CORS_ORIGINS",
        "https://zaara.example.com/, *, https://alt.example.com",
    )
    loaded = Settings.from_env(env_file=empty_env)
    assert loaded.cors_origins == (
        "https://zaara.example.com",
        "https://alt.example.com",
    )
    assert config.resolve_cors_origins(public_enabled=True, raw_origins="*") == ()
