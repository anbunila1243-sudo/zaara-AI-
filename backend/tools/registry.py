"""Decorator-based tool registry and OpenAI-compatible schema generator."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
import inspect
import json
import logging
from typing import Any, TypeVar

logger = logging.getLogger(__name__)

_F = TypeVar("_F", bound=Callable[..., Any])


@dataclass(frozen=True, slots=True)
class RegisteredTool:
    """Metadata and callable for a registered Jarvis tool."""

    name: str
    description: str
    func: Callable[..., Any]
    schema: dict[str, Any]


def _build_schema(
    name: str,
    description: str,
    func: Callable[..., Any],
    params: dict[str, dict[str, Any]] | None,
) -> dict[str, Any]:
    """Generate an OpenAI/Groq function-calling schema from a params dict."""
    sig = inspect.signature(func)
    properties: dict[str, dict[str, Any]] = {}
    required: list[str] = []

    for param_name, spec in (params or {}).items():
        prop: dict[str, Any] = {
            "type": spec.get("type", "string"),
            "description": spec.get("description", ""),
        }
        if "enum" in spec:
            prop["enum"] = list(spec["enum"])
        properties[param_name] = prop

        if "required" in spec:
            is_required = bool(spec["required"])
        else:
            sig_param = sig.parameters.get(param_name)
            is_required = sig_param is None or sig_param.default is inspect.Parameter.empty

        if is_required:
            required.append(param_name)

    return {
        "type": "function",
        "function": {
            "name": name,
            "description": description,
            "parameters": {
                "type": "object",
                "properties": properties,
                "required": required,
            },
        },
    }


class ToolRegistry:
    """Stores tool callables, their JSON schemas, and dispatches calls safely."""

    def __init__(self) -> None:
        self._tools: dict[str, RegisteredTool] = {}

    def register(
        self,
        *,
        name: str | None = None,
        description: str | None = None,
        params: dict[str, dict[str, Any]] | None = None,
    ) -> Callable[[_F], _F]:
        """Decorator that registers a tool function and builds its JSON schema."""

        def decorator(func: _F) -> _F:
            tool_name = (name or func.__name__).strip()
            tool_desc = (description or inspect.getdoc(func) or tool_name).strip()
            schema = _build_schema(tool_name, tool_desc, func, params)
            self._tools[tool_name] = RegisteredTool(
                name=tool_name,
                description=tool_desc,
                func=func,
                schema=schema,
            )
            logger.debug("Registered tool '%s'", tool_name)
            return func

        return decorator

    def get_schemas(self) -> list[dict[str, Any]]:
        """Return OpenAI-compatible tool definitions for all registered tools."""
        return [entry.schema for entry in self._tools.values()]

    def list_tools(self) -> list[str]:
        """Return registered tool names in registration order."""
        return list(self._tools.keys())

    def dispatch(
        self,
        name: str,
        args: dict[str, Any] | str | None = None,
    ) -> str:
        """Execute a registered tool safely and return a string result."""
        entry = self._tools.get(name)
        if entry is None:
            logger.warning("Attempted to dispatch unknown tool '%s'", name)
            return f"Error: Unknown tool '{name}'."

        parsed_args: dict[str, Any]
        if args is None:
            parsed_args = {}
        elif isinstance(args, str):
            try:
                loaded = json.loads(args) if args.strip() else {}
            except json.JSONDecodeError as exc:
                logger.warning("Invalid JSON arguments for tool '%s': %s", name, exc)
                return f"Error: Invalid JSON arguments for tool '{name}': {exc}"
            if not isinstance(loaded, dict):
                return f"Error: Tool arguments for '{name}' must be a JSON object."
            parsed_args = loaded
        elif isinstance(args, dict):
            parsed_args = args
        else:
            return f"Error: Unsupported arguments type for tool '{name}'."

        try:
            result = entry.func(**parsed_args)
            return "" if result is None else str(result)
        except Exception as exc:  # noqa: BLE001 - tools must not crash brain loop
            logger.exception("Tool '%s' raised an error", name)
            return f"Error executing '{name}': {exc}"


default_registry = ToolRegistry()


def tool(
    *,
    name: str | None = None,
    description: str | None = None,
    params: dict[str, dict[str, Any]] | None = None,
    registry: ToolRegistry | None = None,
) -> Callable[[_F], _F]:
    """Register a function on the default (or provided) ToolRegistry."""
    target = registry if registry is not None else default_registry
    return target.register(name=name, description=description, params=params)


def dispatch(name: str, args: dict[str, Any] | str | None = None) -> str:
    """Dispatch a tool call on the default registry."""
    return default_registry.dispatch(name, args)


def get_schemas() -> list[dict[str, Any]]:
    """Return schemas from the default registry."""
    return default_registry.get_schemas()
