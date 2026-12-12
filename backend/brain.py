"""Groq LLM tool-calling loop for Jarvis."""

from __future__ import annotations

import logging
from typing import Any

from groq import Groq

from config import Settings
import tools as _tools  # noqa: F401 - ensures default tools are registered
from tools.notes import set_notes_db_path
from tools.registry import ToolRegistry, default_registry

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = (
    "You are Jarvis, a helpful local voice assistant. "
    "Give short, natural, speakable replies without heavy markdown formatting. "
    "Always reply in the same language the user used (Tamil in Tamil script if the user used Tamil, "
    "or English if the user used English). "
    "Use the available tools whenever you need current time, calculations, weather, Wikipedia info, "
    "reminders, notes, allowlisted apps, or YouTube search, and never fabricate tool outputs."
)


def _serialize_tool_calls(tool_calls: list[Any]) -> list[dict[str, Any]]:
    """Convert SDK tool call objects into plain dicts for chat history messages."""
    serialized: list[dict[str, Any]] = []
    for tc in tool_calls:
        fn = getattr(tc, "function", None)
        serialized.append(
            {
                "id": getattr(tc, "id", ""),
                "type": getattr(tc, "type", "function"),
                "function": {
                    "name": getattr(fn, "name", ""),
                    "arguments": getattr(fn, "arguments", "{}"),
                },
            }
        )
    return serialized


class Brain:
    """Orchestrates LLM completions and bounded tool-calling loops via Groq."""

    def __init__(
        self,
        settings: Settings | None = None,
        *,
        client: Any | None = None,
        registry: ToolRegistry | None = None,
        system_prompt: str = SYSTEM_PROMPT,
    ) -> None:
        self.settings = settings or Settings.from_env()
        self._client = client
        self.registry = registry or default_registry
        self.system_prompt = system_prompt
        self.model = self.settings.groq_model
        self.max_iterations = max(1, self.settings.max_tool_iterations)
        set_notes_db_path(self.settings.db_path)

    def _get_client(self) -> Any:
        """Return an initialized Groq client, reading GROQ_API_KEY from Settings."""
        if self._client is not None:
            return self._client
        api_key = self.settings.groq_api_key.strip()
        if not api_key:
            raise RuntimeError(
                "GROQ_API_KEY is not set. Add GROQ_API_KEY to backend/.env before calling the LLM."
            )
        self._client = Groq(api_key=api_key)
        return self._client

    def run_turn(self, history: list[dict[str, Any]]) -> str:
        """Run one conversation turn with up to `max_iterations` tool calls."""
        client = self._get_client()
        messages: list[dict[str, Any]] = [
            {"role": "system", "content": self.system_prompt},
            *history,
        ]
        schemas = self.registry.get_schemas()

        for iteration in range(1, self.max_iterations + 1):
            logger.debug("Brain iteration %d/%d (model=%s)", iteration, self.max_iterations, self.model)
            request_kwargs: dict[str, Any] = {
                "model": self.model,
                "messages": messages,
            }
            if schemas:
                request_kwargs["tools"] = schemas
                request_kwargs["tool_choice"] = "auto"

            response = client.chat.completions.create(**request_kwargs)
            message = response.choices[0].message
            tool_calls = getattr(message, "tool_calls", None) or []

            if not tool_calls:
                reply = (getattr(message, "content", None) or "").strip()
                logger.info("Brain produced final reply (%d chars) in %d iteration(s)", len(reply), iteration)
                return reply

            messages.append(
                {
                    "role": "assistant",
                    "content": getattr(message, "content", None) or "",
                    "tool_calls": _serialize_tool_calls(tool_calls),
                }
            )

            for tc in tool_calls:
                tc_id = getattr(tc, "id", "")
                fn = getattr(tc, "function", None)
                fn_name = getattr(fn, "name", "")
                raw_args = getattr(fn, "arguments", "{}")
                logger.info("Dispatching tool '%s'", fn_name)
                result = self.registry.dispatch(fn_name, raw_args)
                messages.append(
                    {
                        "role": "tool",
                        "tool_call_id": tc_id,
                        "content": result,
                    }
                )

        logger.warning("Brain stopped after reaching max_iterations=%d", self.max_iterations)
        return "I reached the maximum tool steps for this request. Please try asking in a simpler way."


def run_turn(
    history: list[dict[str, Any]],
    *,
    settings: Settings | None = None,
    client: Any | None = None,
    registry: ToolRegistry | None = None,
) -> str:
    """Convenience function wrapping `Brain.run_turn`."""
    return Brain(settings=settings, client=client, registry=registry).run_turn(history)
