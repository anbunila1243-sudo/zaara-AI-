"""Live web search tool using DuckDuckGo (no API key required)."""

from __future__ import annotations

import logging
import os
from typing import Any

try:
    from duckduckgo_search import DDGS
except ImportError:  # pragma: no cover - allows importing tools before pip install
    DDGS = None  # type: ignore[assignment]

import config
from tools.registry import default_registry, tool

logger = logging.getLogger(__name__)

_NO_RESULTS_TEXT = "No live results found"
_DISABLED_TEXT = "Web search is disabled"


def _is_web_search_enabled() -> bool:
    """Check runtime WEB_SEARCH_ENABLED env override, falling back to config."""
    raw = os.getenv("WEB_SEARCH_ENABLED")
    if raw is not None and raw.strip():
        return config.parse_bool_env(raw, config.WEB_SEARCH_ENABLED)
    return bool(config.WEB_SEARCH_ENABLED)


def _clean_field(value: Any) -> str:
    """Collapse internal newlines and whitespace for single-line formatting."""
    if value is None:
        return ""
    return " ".join(str(value).split())


def _format_results(raw_results: Any, limit: int) -> list[str]:
    """Format up to `limit` DDGS results as single-line plain text entries."""
    if not raw_results:
        return []

    lines: list[str] = []
    for item in raw_results:
        if not isinstance(item, dict):
            continue
        title = _clean_field(item.get("title")) or "Untitled"
        date = _clean_field(item.get("date") or item.get("published"))
        snippet = _clean_field(
            item.get("body") or item.get("snippet") or item.get("description")
        )
        url = _clean_field(item.get("href") or item.get("url") or item.get("link"))
        if not (snippet or url or item.get("title")):
            continue

        header = f"{title} ({date})" if date else title
        parts = [f"{len(lines) + 1}. {header}"]
        if snippet:
            parts.append(snippet)
        entry = ": ".join(parts)
        if url:
            entry = f"{entry} — {url}"
        lines.append(entry)
        if len(lines) >= limit:
            break

    return lines


@tool(
    name="web_search",
    description=(
        "Search the live web for current events, news, office holders, prices, "
        "sports scores, or recent facts."
    ),
    params={
        "query": {
            "type": "string",
            "description": "The search query, e.g. 'Tamil Nadu chief minister'",
        }
    },
)
def web_search(query: str) -> str:
    """Search DuckDuckGo and return formatted live results with URLs."""
    if not _is_web_search_enabled():
        logger.info("web_search skipped: Web search is disabled")
        return _DISABLED_TEXT

    cleaned = _clean_field(query)
    if not cleaned:
        logger.error("web_search called with an empty query")
        return _NO_RESULTS_TEXT

    max_results = config.WEB_SEARCH_MAX_RESULTS
    timeout = config.WEB_SEARCH_TIMEOUT_SECONDS

    try:
        ddgs_cls = DDGS
        if ddgs_cls is None:
            from duckduckgo_search import DDGS as runtime_ddgs

            ddgs_cls = runtime_ddgs
        raw_results = ddgs_cls(timeout=timeout).text(
            cleaned,
            max_results=max_results,
            region="in-en",
        )
    except Exception as exc:  # noqa: BLE001 - never crash the brain loop
        logger.error("web_search error for query=%s: %s", cleaned, exc)
        logger.info("web_search query=%s results=%d", cleaned, 0)
        return _NO_RESULTS_TEXT

    lines = _format_results(raw_results, limit=max_results)
    logger.info("web_search query=%s results=%d", cleaned, len(lines))
    if not lines:
        logger.error("web_search returned no live results for query=%s", cleaned)
        return _NO_RESULTS_TEXT

    return "\n".join(lines)


_web_search_entry = default_registry._tools.get("web_search")
if _web_search_entry is not None:
    _params_schema = _web_search_entry.schema.setdefault("function", {}).setdefault(
        "parameters", {}
    )
    _params_schema["required"] = ["query"]
    _params_schema["additionalProperties"] = False
