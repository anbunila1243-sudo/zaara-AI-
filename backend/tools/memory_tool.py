"""Long-term semantic memory tools for Jarvis (remember and recall_memory)."""

from __future__ import annotations

import logging
import re

from memory.store import MemoryStore
from tools.registry import tool

logger = logging.getLogger(__name__)

_MEMORY_STORE: MemoryStore | None = None

_SECRET_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("API key name", re.compile(r"\bgroq_api_key\b", re.IGNORECASE)),
    ("API token", re.compile(r"\b(?:gsk_[A-Za-z0-9_-]{3,}|sk-[A-Za-z0-9_-]{8,}|gh[po]_[A-Za-z0-9]{8,}|AIza[A-Za-z0-9_-]{8,})\b")),
    (
        "credential or token",
        re.compile(
            r"\b(?:password|passcode|api[_ ]?key|secret[_ ]?key|access[_ ]?token|auth[_ ]?token|bearer\s+[A-Za-z0-9._-]+|token\s*(?:is|=|:))\b",
            re.IGNORECASE,
        ),
    ),
    ("card-like number", re.compile(r"(?<!\d)\d(?:[ -]?\d){12,18}(?!\d)")),
)


def configure_memory_store(store: MemoryStore | None) -> None:
    """Set the shared MemoryStore instance used by memory tools."""
    global _MEMORY_STORE
    _MEMORY_STORE = store


def get_memory_store() -> MemoryStore:
    """Return the active MemoryStore, creating a default one lazily if needed."""
    global _MEMORY_STORE
    if _MEMORY_STORE is None:
        _MEMORY_STORE = MemoryStore()
    return _MEMORY_STORE


def detect_secret_reason(text: str) -> str | None:
    """Return a reason string if text appears to contain a secret, else None."""
    for label, pattern in _SECRET_PATTERNS:
        if pattern.search(text):
            return label
    return None


@tool(
    name="remember",
    description=(
        "Save a fact about the user or their preferences to long-term memory. "
        "Call this when the user says 'remember that', 'gnabagam vechuko', 'note panikko', "
        "or similar, and only for facts about the user or their preferences. "
        "Never store secrets, API keys, tokens, passwords, or card numbers."
    ),
    params={
        "fact": {
            "type": "string",
            "description": "Concise fact about the user or their preference to remember.",
            "required": True,
        }
    },
)
def remember(fact: str) -> str:
    """Store a user fact in semantic memory after checking for secrets."""
    cleaned = fact.strip()
    if not cleaned:
        raise ValueError("Memory fact cannot be empty.")

    secret_reason = detect_secret_reason(cleaned)
    if secret_reason is not None:
        logger.warning("Refused to store memory containing %s.", secret_reason)
        return (
            f"I cannot remember that because it appears to contain a {secret_reason}. "
            "For your safety, I do not store API keys, tokens, passwords, or card numbers."
        )

    memory_id = get_memory_store().remember(cleaned)
    logger.info("Remembered fact #%d via tool", memory_id)
    return f"I'll remember that: {cleaned}"


@tool(
    name="recall_memory",
    description="Search long-term memory for facts relevant to a query.",
    params={
        "query": {
            "type": "string",
            "description": "Topic or question to search in remembered facts.",
            "required": True,
        }
    },
)
def recall_memory(query: str) -> list[str]:
    """Return the top matching remembered facts as a list of strings."""
    cleaned = query.strip()
    if not cleaned:
        return []
    return get_memory_store().recall_texts(cleaned)
