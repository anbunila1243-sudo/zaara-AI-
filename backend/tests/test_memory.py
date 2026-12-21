"""Tests for Phase 3 semantic memory, secret filtering, and brain injection."""

from __future__ import annotations

import hashlib
import logging
from pathlib import Path
import re
from types import SimpleNamespace

import numpy as np
import pytest

from brain import Brain
from config import Settings
from memory.embedder import Embedder
from memory.store import MemoryStore
from tools import memory_tool
from tools.registry import ToolRegistry


def _fake_bow_embed(text: str, dims: int = 64) -> np.ndarray:
    """Deterministic hashed bag-of-words embedding without downloading any model."""
    vec = np.zeros(dims, dtype=np.float32)
    tokens = re.findall(r"\w+", text.lower())
    for token in tokens:
        digest = hashlib.sha256(token.encode("utf-8")).digest()
        idx = int.from_bytes(digest[:4], "little") % dims
        vec[idx] += 1.0
    return vec


def _make_response(content: str):
    msg = SimpleNamespace(content=content, tool_calls=[])
    return SimpleNamespace(choices=[SimpleNamespace(message=msg)])


class _FakeCompletions:
    def __init__(self, reply: str = "Got it.") -> None:
        self._reply = reply
        self.calls: list[dict] = []

    def create(self, **kwargs):
        self.calls.append(kwargs)
        return _make_response(self._reply)


class _FakeGroqClient:
    def __init__(self, reply: str = "Got it.") -> None:
        self.completions = _FakeCompletions(reply=reply)
        self.chat = SimpleNamespace(completions=self.completions)


def test_store_and_recall_round_trip_ranking(tmp_path: Path) -> None:
    """Right memory ranks first in a temp SQLite store."""
    store = MemoryStore(
        db_path=tmp_path / "jarvis.db",
        embedder=Embedder(embed_fn=_fake_bow_embed),
        top_k=3,
        min_score=0.2,
    )
    store.remember("User loves South Indian filter coffee in the morning")
    store.remember("User works on Python robotics projects")
    store.remember("User lives in Chennai")

    matches = store.recall("morning filter coffee")
    assert len(matches) >= 1
    assert "filter coffee" in matches[0].text


def test_recall_threshold_returns_empty_for_unrelated_query(tmp_path: Path) -> None:
    """Unrelated queries below min_score return an empty list."""
    store = MemoryStore(
        db_path=tmp_path / "jarvis.db",
        embedder=Embedder(embed_fn=_fake_bow_embed),
        top_k=3,
        min_score=0.35,
    )
    store.remember("User prefers dark mode in VS Code")

    assert store.recall("quantum chromodynamics thermodynamics") == []
    assert store.recall_texts("quantum chromodynamics thermodynamics") == []


def test_recall_respects_top_k_limit(tmp_path: Path) -> None:
    """Recall returns at most top_k memories."""
    store = MemoryStore(
        db_path=tmp_path / "jarvis.db",
        embedder=Embedder(embed_fn=_fake_bow_embed),
        top_k=2,
        min_score=0.1,
    )
    for idx in range(5):
        store.remember(f"User likes Tamil music track {idx}")

    results = store.recall_texts("Tamil music")
    assert len(results) == 2


def test_secret_refusal_stores_nothing(tmp_path: Path) -> None:
    """remember() refuses API keys, tokens, passwords, and card-like numbers."""
    store = MemoryStore(
        db_path=tmp_path / "jarvis.db",
        embedder=Embedder(embed_fn=_fake_bow_embed),
    )
    memory_tool.configure_memory_store(store)

    for secret_fact in (
        "my GROQ_API_KEY is gsk_123",
        "my password is supersecret",
        "my card is 4111 1111 1111 1111",
    ):
        reply = memory_tool.remember(secret_fact)
        assert "cannot remember" in reply.lower()

    assert store.count() == 0

    ok_reply = memory_tool.remember("User speaks Tamil and English")
    assert "remember" in ok_reply.lower()
    assert store.count() == 1
    assert memory_tool.recall_memory("Tamil English") == ["User speaks Tamil and English"]


def test_brain_injects_recalled_memories_into_system_prompt(tmp_path: Path) -> None:
    """Brain injects 'Known about the user:' and recalled facts into system prompt."""
    store = MemoryStore(
        db_path=tmp_path / "jarvis.db",
        embedder=Embedder(embed_fn=_fake_bow_embed),
        top_k=3,
        min_score=0.2,
    )
    store.remember("User drinks filter coffee every morning")

    client = _FakeGroqClient("I can suggest a great filter coffee spot.")
    brain = Brain(
        Settings(groq_api_key="test-key", db_path=tmp_path / "jarvis.db"),
        client=client,
        registry=ToolRegistry(),
        memory_store=store,
    )

    reply = brain.run_turn([{"role": "user", "content": "What should I drink this morning coffee?"}])
    assert reply == "I can suggest a great filter coffee spot."

    system_msg = client.completions.calls[0]["messages"][0]
    assert system_msg["role"] == "system"
    assert "Known about the user:" in system_msg["content"]
    assert "User drinks filter coffee every morning" in system_msg["content"]


def test_brain_with_no_memories_omits_known_section(tmp_path: Path) -> None:
    """Brain with empty memory store does not add 'Known about the user' section."""
    store = MemoryStore(
        db_path=tmp_path / "jarvis.db",
        embedder=Embedder(embed_fn=_fake_bow_embed),
    )
    client = _FakeGroqClient("Hello!")
    brain = Brain(
        Settings(groq_api_key="test-key", db_path=tmp_path / "jarvis.db"),
        client=client,
        registry=ToolRegistry(),
        memory_store=store,
    )

    reply = brain.run_turn([{"role": "user", "content": "Hi Jarvis"}])
    assert reply == "Hello!"
    system_msg = client.completions.calls[0]["messages"][0]
    assert "Known about the user" not in system_msg["content"]


def test_brain_logs_recall_failure_and_completes_turn(tmp_path: Path, caplog) -> None:
    """If embedder raises during recall, error is logged and LLM turn completes."""

    def broken_embed(_text: str) -> np.ndarray:
        raise RuntimeError("embedding backend exploded")

    store = MemoryStore(
        db_path=tmp_path / "jarvis.db",
        embedder=Embedder(embed_fn=_fake_bow_embed),
    )
    store.remember("User likes cricket")
    # Swap to broken embedder after storing so recall triggers embedding and raises.
    store.embedder = Embedder(embed_fn=broken_embed)

    client = _FakeGroqClient("Still working fine.")
    brain = Brain(
        Settings(groq_api_key="test-key", db_path=tmp_path / "jarvis.db"),
        client=client,
        registry=ToolRegistry(),
        memory_store=store,
    )

    with caplog.at_level(logging.ERROR):
        reply = brain.run_turn([{"role": "user", "content": "Tell me about cricket"}])

    assert reply == "Still working fine."
    assert any("Memory recall failed" in record.message for record in caplog.records)
    system_msg = client.completions.calls[0]["messages"][0]
    assert "Known about the user" not in system_msg["content"]


def test_remember_skips_duplicate_case_insensitive(tmp_path: Path, caplog) -> None:
    """Duplicate memory text (stripped, case-insensitive) returns existing id without inserting."""
    store = MemoryStore(
        db_path=tmp_path / "jarvis.db",
        embedder=Embedder(embed_fn=_fake_bow_embed),
    )

    first_id = store.remember("My name is Anbu")
    with caplog.at_level(logging.INFO):
        second_id = store.remember("  my name is anbu  ")

    assert second_id == first_id
    assert store.count() == 1
    assert any("Duplicate memory skipped" in record.message for record in caplog.records)


def test_brain_auto_save_fallback_stores_favourite_statement(tmp_path: Path, caplog) -> None:
    """Statement 'en favourite food briyani' with no tool call stores one captured-fact row."""
    store = MemoryStore(
        db_path=tmp_path / "jarvis.db",
        embedder=Embedder(embed_fn=_fake_bow_embed),
        top_k=3,
        min_score=0.2,
    )
    client = _FakeGroqClient("Briyani is delicious!")
    brain = Brain(
        Settings(groq_api_key="test-key", db_path=tmp_path / "jarvis.db"),
        client=client,
        registry=ToolRegistry(),
        memory_store=store,
    )

    with caplog.at_level(logging.INFO):
        brain.run_turn([{"role": "user", "content": "en favourite food briyani"}])

    assert store.count() == 1
    assert "Auto-saved memory #1" in caplog.text
    assert store.recall_texts("briyani") == ["Favourite food: briyani"]


def test_brain_auto_save_fallback_stores_name_and_location(tmp_path: Path, caplog) -> None:
    """Name and location statements store captured facts when no tool call occurs."""
    store = MemoryStore(
        db_path=tmp_path / "jarvis.db",
        embedder=Embedder(embed_fn=_fake_bow_embed),
        top_k=3,
        min_score=0.2,
    )
    client = _FakeGroqClient("Vanakkam Anbu!")
    brain = Brain(
        Settings(groq_api_key="test-key", db_path=tmp_path / "jarvis.db"),
        client=client,
        registry=ToolRegistry(),
        memory_store=store,
    )

    with caplog.at_level(logging.INFO):
        brain.run_turn([{"role": "user", "content": "En peru Anbu"}])
        brain.run_turn([{"role": "user", "content": "Naan Chennai-la irukken"}])

    assert store.count() == 2
    assert "Auto-saved memory #1" in caplog.text
    assert "Auto-saved memory #2" in caplog.text
    assert store.recall_texts("Anbu") == ["Name: Anbu"]
    assert store.recall_texts("Chennai") == ["Location: Chennai"]


def test_brain_auto_save_fallback_skips_questions(tmp_path: Path) -> None:
    """Question ending with '?' stores nothing."""
    store = MemoryStore(
        db_path=tmp_path / "jarvis.db",
        embedder=Embedder(embed_fn=_fake_bow_embed),
        top_k=3,
        min_score=0.2,
    )
    client = _FakeGroqClient("I don't know yet.")
    brain = Brain(
        Settings(groq_api_key="test-key", db_path=tmp_path / "jarvis.db"),
        client=client,
        registry=ToolRegistry(),
        memory_store=store,
    )

    brain.run_turn([{"role": "user", "content": "En peru enna?"}])
    brain.run_turn([{"role": "user", "content": "en favourite food enna?"}])
    brain.run_turn([{"role": "user", "content": "What is my favourite food?"}])
    assert store.count() == 0


def test_brain_auto_save_fallback_blocks_secrets(tmp_path: Path) -> None:
    """Secret statements store nothing via auto-save fallback or direct store.remember."""
    store = MemoryStore(
        db_path=tmp_path / "jarvis.db",
        embedder=Embedder(embed_fn=_fake_bow_embed),
        top_k=3,
        min_score=0.2,
    )
    client = _FakeGroqClient("I won't save secrets.")
    brain = Brain(
        Settings(groq_api_key="test-key", db_path=tmp_path / "jarvis.db"),
        client=client,
        registry=ToolRegistry(),
        memory_store=store,
    )

    brain.run_turn([{"role": "user", "content": "My favourite GROQ_API_KEY is gsk_123"}])
    brain.run_turn([{"role": "user", "content": "My favourite token abc123"}])
    brain.run_turn([{"role": "user", "content": "My name is Anbu and my password is secret"}])
    with pytest.raises(ValueError):
        store.remember("my GROQ_API_KEY is gsk_123")
    with pytest.raises(ValueError):
        store.remember("my token is abc123")
    with pytest.raises(ValueError):
        store.remember("my password is secret")
    assert store.count() == 0


