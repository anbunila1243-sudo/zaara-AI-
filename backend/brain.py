"""Groq LLM tool-calling loop with semantic memory injection for Jarvis."""

from __future__ import annotations

from collections.abc import Callable
import json
import logging
import re
from typing import Any

from groq import Groq

from config import Settings
from memory.embedder import Embedder
from memory.store import MemoryStore
import tools as _tools  # noqa: F401 - ensures default tools are registered
from tools.memory_tool import configure_memory_store, detect_secret_reason
from tools.notes import set_notes_db_path
from tools.registry import ToolRegistry, default_registry

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = (
    "You are Zaara, a helpful local voice assistant. "
    "Give short, natural, speakable replies without heavy markdown formatting. "
    "Always reply in the same language the user used (Tamil in Tamil script if the user used Tamil, "
    "or English if the user used English). "
    "Use the available tools whenever you need current time, calculations, weather, Wikipedia info, "
    "reminders, notes, long-term memory, allowlisted apps, or YouTube search, and never fabricate tool outputs. "
    "For current events, news, office holders, prices, scores, or anything that may have changed, "
    "call web_search first and answer from its results. Mention the source name. "
    "If the results do not answer the question, say so instead of guessing."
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


def _normalize_tool_call_key(fn_name: str, raw_args: Any) -> tuple[str, str]:
    """Return a canonical (tool_name, args_json) key for deduplicating failed tool calls."""
    if raw_args is None:
        normalized_args = "{}"
    elif isinstance(raw_args, str):
        stripped = raw_args.strip()
        if not stripped:
            normalized_args = "{}"
        else:
            try:
                parsed = json.loads(stripped)
            except json.JSONDecodeError:
                normalized_args = stripped
            else:
                normalized_args = json.dumps(parsed, sort_keys=True, ensure_ascii=False)
    elif isinstance(raw_args, dict):
        normalized_args = json.dumps(raw_args, sort_keys=True, ensure_ascii=False)
    else:
        normalized_args = str(raw_args)
    return (fn_name, normalized_args)


def _should_block_repeat_call(result: str) -> bool:
    """Return True if repeating the same tool with identical arguments should be skipped."""
    cleaned = result.strip()
    return cleaned == "No live results found" or cleaned.startswith("Invalid arguments")


def _latest_user_message(history: list[dict[str, Any]]) -> str:
    """Return the content of the most recent user message in history."""
    for message in reversed(history):
        if message.get("role") == "user":
            content = message.get("content")
            if isinstance(content, str) and content.strip():
                return content.strip()
    return ""


def _extract_remember_fact(raw_args: Any) -> str:
    """Extract the 'fact' string from raw remember tool arguments if present."""
    if isinstance(raw_args, dict):
        return str(raw_args.get("fact", "")).strip()
    if isinstance(raw_args, str) and raw_args.strip():
        try:
            parsed = json.loads(raw_args)
        except json.JSONDecodeError:
            return ""
        if isinstance(parsed, dict):
            return str(parsed.get("fact", "")).strip()
    return ""


_NAME_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"\ben\s+peru\s+(?P<val>[^.!?\n,;]+)", re.IGNORECASE),
    re.compile(r"\bmy\s+name\s+is\s+(?P<val>[^.!?\n,;]+)", re.IGNORECASE),
)

_LOCATION_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"\bnaan\s+(?P<val>.+?)[-\s]+la\s+irukken\b", re.IGNORECASE),
    re.compile(r"\bi\s+live\s+in\s+(?P<val>[^.!?\n,;]+)", re.IGNORECASE),
)

_FAVOURITE_KV_PATTERN = re.compile(
    r"\bfavou?rite(?:\s+(?P<cat>[A-Za-z0-9_]+))?\s*(?:\bis\b|:|=)\s*(?P<val>[^.!?\n,;]+)",
    re.IGNORECASE,
)
_FAVOURITE_PAIR_PATTERN = re.compile(
    r"\bfavou?rite\s+(?P<cat>[A-Za-z0-9_]+)\s+(?P<val>[^.!?\n,;]+)",
    re.IGNORECASE,
)
_FAVOURITE_SIMPLE_PATTERN = re.compile(
    r"\bfavou?rite\s+(?P<val>[^.!?\n,;]+)",
    re.IGNORECASE,
)
_EXTRA_SECRET_PATTERN = re.compile(
    r"\b(?:groq_api_key|password|passcode|token)\b",
    re.IGNORECASE,
)


def _clean_captured_value(raw: str) -> str:
    """Trim whitespace and trailing punctuation from a captured statement value."""
    return raw.strip(" \t\r\n.!?,;:\"'")


def _extract_auto_memory_fact(user_message: str) -> str | None:
    """Extract a concise normalized fact from supported personal statements."""
    cleaned = user_message.strip()
    if not cleaned or cleaned.endswith("?"):
        return None

    for pattern in _NAME_PATTERNS:
        match = pattern.search(cleaned)
        if match:
            value = _clean_captured_value(match.group("val"))
            if value:
                return f"Name: {value}"

    for pattern in _LOCATION_PATTERNS:
        match = pattern.search(cleaned)
        if match:
            value = _clean_captured_value(match.group("val"))
            if value:
                return f"Location: {value}"

    fav_kv = _FAVOURITE_KV_PATTERN.search(cleaned)
    if fav_kv:
        raw_cat = fav_kv.group("cat")
        value = _clean_captured_value(fav_kv.group("val"))
        if value:
            if raw_cat:
                return f"Favourite {raw_cat.strip().lower()}: {value}"
            return f"Favourite: {value}"

    fav_pair = _FAVOURITE_PAIR_PATTERN.search(cleaned)
    if fav_pair:
        category = fav_pair.group("cat").strip().lower()
        value = _clean_captured_value(fav_pair.group("val"))
        if category and value:
            return f"Favourite {category}: {value}"

    fav_simple = _FAVOURITE_SIMPLE_PATTERN.search(cleaned)
    if fav_simple:
        value = _clean_captured_value(fav_simple.group("val"))
        if value:
            return f"Favourite: {value}"

    return None


class Brain:
    """Orchestrates LLM completions, semantic memory recall, and tool loops via Groq."""

    def __init__(
        self,
        settings: Settings | None = None,
        *,
        client: Any | None = None,
        registry: ToolRegistry | None = None,
        memory_store: MemoryStore | None = None,
        system_prompt: str = SYSTEM_PROMPT,
        on_tool_call: Callable[[str, str], Any] | None = None,
    ) -> None:
        self.settings = settings or Settings.from_env()
        self._client = client
        self.registry = registry or default_registry
        self.system_prompt = system_prompt
        self.on_tool_call = on_tool_call
        self.model = self.settings.groq_model
        self.max_iterations = max(1, self.settings.max_tool_iterations)

        set_notes_db_path(self.settings.db_path)
        self.memory_store = memory_store or MemoryStore(
            db_path=self.settings.db_path,
            embedder=Embedder(
                model_name=self.settings.embedding_model,
                fallback_model_name=self.settings.embedding_fallback_model,
            ),
            top_k=self.settings.memory_top_k,
            min_score=self.settings.memory_min_score,
        )
        configure_memory_store(self.memory_store)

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

    def _recall_memories(self, history: list[dict[str, Any]]) -> tuple[list[str], list[float]]:
        """Recall top relevant user memories and optional similarity scores."""
        query = _latest_user_message(history)
        if not query:
            return [], []

        try:
            if hasattr(self.memory_store, "recall"):
                matches = self.memory_store.recall(query)
                return [m.text for m in matches], [float(m.score) for m in matches]
            return self.memory_store.recall_texts(query), []
        except Exception:  # noqa: BLE001 - memory recall failure must never break a turn
            logger.exception("Memory recall failed; continuing without injected memories.")
            return [], []

    def _format_system_prompt(self, memories: list[str]) -> str:
        """Format the system prompt, injecting recalled memories when present."""
        if not memories:
            return self.system_prompt

        bullet_list = "\n".join(f"- {item}" for item in memories)
        return f"{self.system_prompt}\n\nKnown about the user:\n{bullet_list}"

    def _build_system_prompt(self, history: list[dict[str, Any]]) -> str:
        """Inject top relevant user memories into the system prompt if available."""
        memories, _ = self._recall_memories(history)
        return self._format_system_prompt(memories)

    def _maybe_auto_save_memory(self, history: list[dict[str, Any]], called_remember: bool) -> None:
        """Deterministic fallback to store captured personal facts if LLM skipped remember."""
        if called_remember:
            return

        user_msg = _latest_user_message(history)
        fact = _extract_auto_memory_fact(user_msg)
        if fact is None:
            return

        secret_reason = detect_secret_reason(user_msg) or detect_secret_reason(fact)
        if secret_reason is None and (
            _EXTRA_SECRET_PATTERN.search(user_msg) or _EXTRA_SECRET_PATTERN.search(fact)
        ):
            secret_reason = "sensitive credential"
        if secret_reason is not None:
            logger.warning(
                "Auto-save memory skipped due to sensitive content (%s).",
                secret_reason,
            )
            return

        try:
            memory_id = self.memory_store.remember(fact)
            logger.info("Auto-saved memory #%d", memory_id)
        except Exception:  # noqa: BLE001 - auto-save failure must never break a turn
            logger.exception("Auto-save memory fallback failed.")

    def _find_tool_schema(self, fn_name: str) -> dict[str, Any] | None:
        """Return the registered schema matching `fn_name`, if present."""
        for schema in self.registry.get_schemas():
            if schema.get("function", {}).get("name") == fn_name:
                return schema
        return None

    def _validate_tool_args(self, fn_name: str, raw_args: Any) -> str | None:
        """Validate raw tool arguments against JSON syntax and schema requirements."""
        if raw_args is None:
            parsed: Any = {}
        elif isinstance(raw_args, str):
            try:
                parsed = json.loads(raw_args) if raw_args.strip() else {}
            except json.JSONDecodeError as exc:
                return (
                    f"Invalid arguments for {fn_name}: invalid JSON ({exc.msg}). "
                    "Retry with the required fields."
                )
        else:
            parsed = raw_args

        if not isinstance(parsed, dict):
            return (
                f"Invalid arguments for {fn_name}: arguments must be a JSON object. "
                "Retry with the required fields."
            )

        schema = self._find_tool_schema(fn_name)
        if schema is None:
            return None

        params = schema.get("function", {}).get("parameters", {})
        required = params.get("required") or []
        missing = [
            key
            for key in required
            if key not in parsed or parsed[key] is None
        ]
        if missing:
            return (
                f"Invalid arguments for {fn_name}: missing required key(s) "
                f"{', '.join(missing)}. Retry with the required fields."
            )

        if params.get("additionalProperties") is False:
            props = params.get("properties") or {}
            extra = [key for key in parsed if key not in props]
            if extra:
                return (
                    f"Invalid arguments for {fn_name}: unexpected key(s) "
                    f"{', '.join(extra)}. Retry with the required fields."
                )

        return None

    def _dispatch_tool(
        self,
        fn_name: str,
        raw_args: Any,
        on_tool_call: Callable[[str, str], Any] | None = None,
    ) -> str:
        """Validate tool arguments, dispatch via registry, and notify callback."""
        validation_error = self._validate_tool_args(fn_name, raw_args)
        if validation_error is not None:
            logger.warning(validation_error)
            result = validation_error
        else:
            result = self.registry.dispatch(fn_name, raw_args)
        callback = on_tool_call if on_tool_call is not None else self.on_tool_call
        if callback is not None:
            try:
                callback(fn_name, result)
            except Exception:  # noqa: BLE001 - callback errors must not crash brain loop
                logger.exception("on_tool_call callback failed for '%s'", fn_name)
        return result

    def run_turn(
        self,
        history: list[dict[str, Any]],
        *,
        on_tool_call: Callable[[str, str], Any] | None = None,
    ) -> str:
        """Run one conversation turn with up to `max_iterations` tool calls."""
        client = self._get_client()
        memories, scores = self._recall_memories(history)
        if scores:
            logger.info(
                "Recalled %d memories (scores=%s)",
                len(memories),
                [round(score, 4) for score in scores],
            )
        else:
            logger.info("Recalled %d memories", len(memories))

        system_content = self._format_system_prompt(memories)
        messages: list[dict[str, Any]] = [
            {"role": "system", "content": system_content},
            *history,
        ]
        schemas = self.registry.get_schemas()
        called_remember = False
        blocked_tool_calls: dict[tuple[str, str], str] = {}

        for iteration in range(1, self.max_iterations + 1):
            logger.debug("Brain iteration %d/%d (model=%s)", iteration, self.max_iterations, self.model)
            request_kwargs: dict[str, Any] = {
                "model": self.model,
                "messages": messages,
            }
            if schemas:
                request_kwargs["tools"] = schemas
                request_kwargs["tool_choice"] = "auto"

            try:
                response = client.chat.completions.create(**request_kwargs)
            except Exception as exc:  # noqa: BLE001 - recover gracefully on Groq 400 tool schema validation
                err_text = str(exc)
                lowered = err_text.lower()
                if (
                    "tool call validation failed" not in lowered
                    and "tool_use_failed" not in lowered
                ):
                    raise
                logger.warning(
                    "Tool call schema validation failed on iteration %d: %s",
                    iteration,
                    err_text,
                )
                messages.append(
                    {
                        "role": "user",
                        "content": (
                            "Invalid arguments for tool call: missing or invalid required fields. "
                            "Retry with the required fields."
                        ),
                    }
                )
                continue

            message = response.choices[0].message
            tool_calls = getattr(message, "tool_calls", None) or []

            if not tool_calls:
                reply = (getattr(message, "content", None) or "").strip()
                self._maybe_auto_save_memory(history, called_remember)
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
                call_key = _normalize_tool_call_key(fn_name, raw_args)
                prior_failure = blocked_tool_calls.get(call_key)
                if prior_failure is not None:
                    logger.info(
                        "Skipping repeated failed tool call '%s' with identical arguments",
                        fn_name,
                    )
                    result = (
                        f"Skipped duplicate call to {fn_name} with the same arguments "
                        f"because it already returned '{prior_failure}'. "
                        "Use different arguments or answer without calling this tool."
                    )
                else:
                    logger.info("Dispatching tool '%s'", fn_name)
                    result = self._dispatch_tool(fn_name, raw_args, on_tool_call=on_tool_call)
                    if _should_block_repeat_call(result):
                        blocked_tool_calls[call_key] = result
                if fn_name == "remember":
                    called_remember = True
                    if result.startswith("I'll remember that: "):
                        saved_text = result.removeprefix("I'll remember that: ")
                        logger.info("Remember tool saved: %s", saved_text)
                    elif "cannot remember" in result.lower() or result.startswith("Error"):
                        logger.info("Remember tool did not save: %s", result)
                    else:
                        saved_text = _extract_remember_fact(raw_args) or result
                        logger.info("Remember tool saved: %s", saved_text)
                messages.append(
                    {
                        "role": "tool",
                        "tool_call_id": tc_id,
                        "content": result,
                    }
                )

        logger.warning(
            "Brain reached max_iterations=%d; making final LLM call without tools",
            self.max_iterations,
        )
        messages.append(
            {
                "role": "user",
                "content": (
                    "Answer now using the tool results you already have. "
                    "Do not call any more tools. If the results are not enough, say so briefly."
                ),
            }
        )
        final_response = client.chat.completions.create(
            model=self.model,
            messages=messages,
            tools=None,
        )
        final_message = final_response.choices[0].message
        reply = (getattr(final_message, "content", None) or "").strip()
        self._maybe_auto_save_memory(history, called_remember)
        return reply


def run_turn(
    history: list[dict[str, Any]],
    *,
    settings: Settings | None = None,
    client: Any | None = None,
    registry: ToolRegistry | None = None,
    memory_store: MemoryStore | None = None,
    on_tool_call: Callable[[str, str], Any] | None = None,
) -> str:
    """Convenience function wrapping `Brain.run_turn`."""
    return Brain(
        settings=settings,
        client=client,
        registry=registry,
        memory_store=memory_store,
        on_tool_call=on_tool_call,
    ).run_turn(history)
