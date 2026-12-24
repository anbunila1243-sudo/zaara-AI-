"""Tests for DuckDuckGo live web_search tool and brain prompt guidance."""

from __future__ import annotations

import logging
from types import SimpleNamespace

import brain
import config
from config import Settings
from memory.embedder import Embedder
from memory.store import MemoryStore
import numpy as np
from tools import web_search as web_search_mod
from tools.registry import default_registry


def test_web_search_formats_results_with_title_date_snippet_and_url(
    monkeypatch,
    caplog,
) -> None:
    """Mocked DDGS output formats max 5 single-line entries with title, date, snippet, URL."""
    captured: dict[str, object] = {}

    class FakeDDGS:
        def __init__(self, timeout: int | None = None) -> None:
            captured["timeout"] = timeout

        def text(
            self,
            query: str,
            *,
            max_results: int = 5,
            region: str = "in-en",
        ) -> list[dict[str, str]]:
            captured["query"] = query
            captured["max_results"] = max_results
            captured["region"] = region
            return [
                {
                    "title": "Tamil Nadu Chief Minister Update",
                    "date": "2026-12-20",
                    "body": "Official cabinet release\nwith details.",
                    "href": "https://news.example.com/tn-cm",
                },
            ] + [
                {
                    "title": f"Result {idx}",
                    "body": f"Snippet {idx}",
                    "href": f"https://example.com/{idx}",
                }
                for idx in range(2, 8)
            ]

    monkeypatch.delenv("WEB_SEARCH_ENABLED", raising=False)
    monkeypatch.setattr(config, "WEB_SEARCH_ENABLED", True)
    monkeypatch.setattr(web_search_mod, "DDGS", FakeDDGS)

    with caplog.at_level(logging.INFO):
        output = web_search_mod.web_search("Tamil Nadu CM yaaru?")

    assert captured == {
        "timeout": 8,
        "query": "Tamil Nadu CM yaaru?",
        "max_results": 5,
        "region": "in-en",
    }
    lines = output.splitlines()
    assert len(lines) == 5
    assert "Tamil Nadu Chief Minister Update" in lines[0]
    assert "2026-12-20" in lines[0]
    assert "Official cabinet release with details." in lines[0]
    assert "https://news.example.com/tn-cm" in lines[0]
    assert "web_search query=Tamil Nadu CM yaaru? results=5" in caplog.text


def test_web_search_empty_results_returns_no_live_results_found(
    monkeypatch,
    caplog,
) -> None:
    """Empty DDGS results return 'No live results found' and log at error + info."""

    class EmptyDDGS:
        def __init__(self, timeout: int | None = None) -> None:
            pass

        def text(self, query: str, *, max_results: int = 5, region: str = "in-en"):
            return []

    monkeypatch.delenv("WEB_SEARCH_ENABLED", raising=False)
    monkeypatch.setattr(config, "WEB_SEARCH_ENABLED", True)
    monkeypatch.setattr(web_search_mod, "DDGS", EmptyDDGS)

    with caplog.at_level(logging.INFO):
        result = web_search_mod.web_search("unknown niche event")

    assert result == "No live results found"
    assert "web_search query=unknown niche event results=0" in caplog.text


def test_web_search_exception_returns_no_live_results_found(
    monkeypatch,
    caplog,
) -> None:
    """Exceptions during DDGS search are logged and return 'No live results found'."""

    class FailingDDGS:
        def __init__(self, timeout: int | None = None) -> None:
            pass

        def text(self, query: str, *, max_results: int = 5, region: str = "in-en"):
            raise TimeoutError("request timed out")

    monkeypatch.delenv("WEB_SEARCH_ENABLED", raising=False)
    monkeypatch.setattr(config, "WEB_SEARCH_ENABLED", True)
    monkeypatch.setattr(web_search_mod, "DDGS", FailingDDGS)

    with caplog.at_level(logging.INFO):
        result = web_search_mod.web_search("latest score")

    assert result == "No live results found"
    assert "request timed out" in caplog.text


def test_web_search_disabled_via_env_returns_disabled_message(monkeypatch) -> None:
    """Setting WEB_SEARCH_ENABLED=false skips DDGS and returns disabled notice."""

    class ShouldNotRunDDGS:
        def __init__(self, timeout: int | None = None) -> None:
            raise AssertionError("DDGS should not be instantiated when disabled")

    monkeypatch.setenv("WEB_SEARCH_ENABLED", "false")
    monkeypatch.setattr(web_search_mod, "DDGS", ShouldNotRunDDGS)

    assert web_search_mod.web_search("Chennai news") == "Web search is disabled"


def test_brain_system_prompt_and_registry_include_web_search() -> None:
    """Brain system prompt instructs web_search usage and strict schema is registered."""
    assert "web_search" in brain.SYSTEM_PROMPT
    assert "web_search" in default_registry.list_tools()

    schemas = {
        s["function"]["name"]: s["function"]["parameters"]
        for s in default_registry.get_schemas()
    }
    params = schemas["web_search"]
    assert params["required"] == ["query"]
    assert params["additionalProperties"] is False
    assert params["properties"] == {
        "query": {
            "type": "string",
            "description": "The search query, e.g. 'Tamil Nadu chief minister'",
        }
    }


def test_web_search_invalid_arguments_returns_retry_message_without_raising(
    monkeypatch,
    tmp_path,
) -> None:
    """Calling web_search with {'cursor': 2, 'id': 2} returns an invalid-arguments message cleanly."""

    class FakeCompletions:
        def __init__(self) -> None:
            self.calls: list[dict] = []

        def create(self, **kwargs):
            self.calls.append(kwargs)
            if len(self.calls) == 1:
                tool_call = SimpleNamespace(
                    id="tc_bad",
                    type="function",
                    function=SimpleNamespace(
                        name="web_search",
                        arguments='{"cursor": 2, "id": 2}',
                    ),
                )
                msg = SimpleNamespace(content="", tool_calls=[tool_call])
            else:
                msg = SimpleNamespace(
                    content="I could not complete that search cleanly.",
                    tool_calls=[],
                )
            return SimpleNamespace(choices=[SimpleNamespace(message=msg)])

    fake_client = SimpleNamespace(chat=SimpleNamespace(completions=FakeCompletions()))
    store = MemoryStore(
        db_path=tmp_path / "jarvis.db",
        embedder=Embedder(embed_fn=lambda _: np.array([1.0, 0.0], dtype=np.float32)),
    )
    b = brain.Brain(
        Settings(groq_api_key="test-key", db_path=tmp_path / "jarvis.db"),
        client=fake_client,
        memory_store=store,
    )

    monkeypatch.setattr(
        web_search_mod,
        "DDGS",
        lambda timeout=8: (_ for _ in ()).throw(AssertionError("DDGS must not run")),
    )

    direct = b._dispatch_tool("web_search", {"cursor": 2, "id": 2})
    assert direct.startswith("Invalid arguments for web_search:")
    assert "Retry with the required fields." in direct

    bad_json = b._dispatch_tool("web_search", '{"query":')
    assert bad_json.startswith("Invalid arguments for web_search:")
    assert "Retry with the required fields." in bad_json

    reply = b.run_turn([{"role": "user", "content": "Tamil Nadu CM yaaru?"}])
    assert reply == "I could not complete that search cleanly."
    second_messages = fake_client.chat.completions.calls[1]["messages"]
    tool_msgs = [m for m in second_messages if m.get("role") == "tool"]
    assert len(tool_msgs) == 1
    assert "Invalid arguments for web_search:" in tool_msgs[0]["content"]
    assert "Retry with the required fields." in tool_msgs[0]["content"]


def test_brain_recovers_from_groq_400_tool_validation_error(tmp_path) -> None:
    """Groq 400 tool call validation error triggers retry inside the 5-iteration loop."""

    class RetryingCompletions:
        def __init__(self) -> None:
            self.calls = 0

        def create(self, **_kwargs):
            self.calls += 1
            if self.calls == 1:
                raise RuntimeError(
                    "Error code: 400 - tool call validation failed: "
                    "parameters for tool web_search did not match schema: missing properties: 'query'"
                )
            msg = SimpleNamespace(content="Recovered answer.", tool_calls=[])
            return SimpleNamespace(choices=[SimpleNamespace(message=msg)])

    fake_client = SimpleNamespace(chat=SimpleNamespace(completions=RetryingCompletions()))
    store = MemoryStore(
        db_path=tmp_path / "jarvis.db",
        embedder=Embedder(embed_fn=lambda _: np.array([1.0, 0.0], dtype=np.float32)),
    )
    b = brain.Brain(
        Settings(groq_api_key="test-key", db_path=tmp_path / "jarvis.db"),
        client=fake_client,
        memory_store=store,
    )

    assert b.run_turn([{"role": "user", "content": "Tamil Nadu CM yaaru?"}]) == "Recovered answer."
    assert fake_client.chat.completions.calls == 2
