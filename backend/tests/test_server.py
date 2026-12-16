"""Tests for Phase 4 FastAPI WebSocket server."""

from __future__ import annotations

from pathlib import Path
from types import SimpleNamespace

from fastapi.testclient import TestClient
import numpy as np

from brain import Brain
from config import Settings
from memory.embedder import Embedder
from memory.store import MemoryStore
from server import create_app
from tools.registry import ToolRegistry, tool


def _make_response(content: str | None = None, tool_calls: list | None = None):
    msg = SimpleNamespace(content=content, tool_calls=tool_calls or [])
    return SimpleNamespace(choices=[SimpleNamespace(message=msg)])


def _make_tool_call(tc_id: str, name: str, arguments: str):
    return SimpleNamespace(
        id=tc_id,
        type="function",
        function=SimpleNamespace(name=name, arguments=arguments),
    )


class _FakeCompletions:
    def __init__(self, responses: list) -> None:
        self._responses = list(responses)
        self.calls: list[dict] = []

    def create(self, **kwargs):
        self.calls.append(kwargs)
        idx = len(self.calls) - 1
        return self._responses[idx] if idx < len(self._responses) else self._responses[-1]


class _FakeGroqClient:
    def __init__(self, responses: list) -> None:
        self.completions = _FakeCompletions(responses)
        self.chat = SimpleNamespace(completions=self.completions)


def test_health_endpoint() -> None:
    """GET /health returns ok."""
    app = create_app(brain_factory=lambda **_: None)
    client = TestClient(app)

    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_websocket_user_text_streams_ordered_events_with_tool_call(tmp_path: Path) -> None:
    """WebSocket emits state thinking -> tool_call -> reply -> state idle in order."""
    reg = ToolRegistry()

    @tool(
        name="echo_tool",
        description="Echo an input.",
        params={"value": {"type": "string"}},
        registry=reg,
    )
    def echo_tool(value: str) -> str:
        return f"tool:{value}"

    groq_client = _FakeGroqClient(
        [
            _make_response(
                tool_calls=[_make_tool_call("tc_1", "echo_tool", '{"value": "hello"}')]
            ),
            _make_response(content="Final answer from Jarvis."),
        ]
    )

    store = MemoryStore(
        db_path=tmp_path / "jarvis.db",
        embedder=Embedder(embed_fn=lambda _: np.array([1.0, 0.0], dtype=np.float32)),
    )

    def make_brain(on_tool_call=None):
        return Brain(
            Settings(groq_api_key="test-key", db_path=tmp_path / "jarvis.db"),
            client=groq_client,
            registry=reg,
            memory_store=store,
            on_tool_call=on_tool_call,
        )

    app = create_app(brain_factory=make_brain)
    client = TestClient(app)

    with client.websocket_connect("/ws") as ws:
        ws.send_json({"type": "user_text", "text": "Run echo tool"})
        events = [ws.receive_json() for _ in range(4)]

    assert events == [
        {"type": "state", "value": "thinking"},
        {"type": "tool_call", "name": "echo_tool", "result": "tool:hello"},
        {"type": "reply", "text": "Final answer from Jarvis."},
        {"type": "state", "value": "idle"},
    ]


def test_websocket_keeps_per_connection_history() -> None:
    """Each WebSocket connection maintains its own conversation history."""
    seen_lengths: list[int] = []

    class _MockBrain:
        def __init__(self, on_tool_call=None) -> None:
            self.on_tool_call = on_tool_call

        def run_turn(self, history: list[dict]) -> str:
            seen_lengths.append(len(history))
            return f"Turn {len(history)}"

    app = create_app(brain_factory=lambda on_tool_call=None: _MockBrain(on_tool_call))
    client = TestClient(app)

    with client.websocket_connect("/ws") as ws1:
        ws1.send_json({"type": "user_text", "text": "Hi"})
        assert ws1.receive_json() == {"type": "state", "value": "thinking"}
        assert ws1.receive_json() == {"type": "reply", "text": "Turn 1"}
        assert ws1.receive_json() == {"type": "state", "value": "idle"}

        ws1.send_json({"type": "user_text", "text": "Follow-up"})
        assert ws1.receive_json() == {"type": "state", "value": "thinking"}
        assert ws1.receive_json() == {"type": "reply", "text": "Turn 3"}
        assert ws1.receive_json() == {"type": "state", "value": "idle"}

    with client.websocket_connect("/ws") as ws2:
        ws2.send_json({"type": "user_text", "text": "Fresh tab"})
        assert ws2.receive_json() == {"type": "state", "value": "thinking"}
        assert ws2.receive_json() == {"type": "reply", "text": "Turn 1"}
        assert ws2.receive_json() == {"type": "state", "value": "idle"}

    assert seen_lengths == [1, 3, 1]
