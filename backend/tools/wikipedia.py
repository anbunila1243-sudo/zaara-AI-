"""Wikipedia summary lookup tool via Wikipedia REST API."""

from __future__ import annotations

import logging
import re
from urllib.parse import quote

import requests

from config import HTTP_TIMEOUT_SECONDS
from tools.registry import tool

logger = logging.getLogger(__name__)

WIKIPEDIA_SUMMARY_URL = "https://en.wikipedia.org/api/rest_v1/page/summary/{title}"
_HEADERS = {"User-Agent": "JarvisVoiceAssistant/0.2 (local-assistant)"}


def _first_n_sentences(text: str, count: int = 3) -> str:
    """Extract up to `count` sentences from a paragraph."""
    cleaned = " ".join(text.split())
    if not cleaned:
        return ""
    sentences = re.split(r"(?<=[.!?])\s+", cleaned)
    return " ".join(sentences[:count]).strip()


@tool(
    name="wikipedia_search",
    description="Look up a topic summary on Wikipedia (returns first 3 sentences).",
    params={
        "topic": {
            "type": "string",
            "description": "Topic or article title to search on Wikipedia.",
            "required": True,
        }
    },
)
def wikipedia_search(topic: str) -> str:
    """Fetch the first 3 sentences of a Wikipedia article summary."""
    cleaned = topic.strip()
    if not cleaned:
        raise ValueError("Topic cannot be empty.")

    slug = quote(cleaned.replace(" ", "_"), safe="")
    url = WIKIPEDIA_SUMMARY_URL.format(title=slug)
    resp = requests.get(url, headers=_HEADERS, timeout=HTTP_TIMEOUT_SECONDS)
    if resp.status_code == 404:
        logger.info("Wikipedia page not found for %r", cleaned)
        return f"No Wikipedia summary found for '{cleaned}'."
    resp.raise_for_status()

    data = resp.json()
    extract = (data.get("extract") or "").strip()
    if not extract:
        return f"No Wikipedia summary text available for '{cleaned}'."

    summary = _first_n_sentences(extract, count=3)
    logger.debug("wikipedia_search(%r) -> %d chars", cleaned, len(summary))
    return summary
