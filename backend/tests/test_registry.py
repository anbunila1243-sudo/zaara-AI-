"""Tests for decorator-based tool registry and dispatch."""

from __future__ import annotations

from tools.registry import ToolRegistry, tool


def test_registry_schema_and_dispatch() -> None:
    """@tool registers function, generates JSON schema, and dispatches calls."""
    reg = ToolRegistry()

    @tool(
        name="greet",
        description="Greet someone.",
        params={
            "name": {"type": "string", "description": "Person name"},
            "excited": {"type": "boolean", "description": "Use exclamation", "required": False},
        },
        registry=reg,
    )
    def greet(name: str, excited: bool = False) -> str:
        return f"Hello {name}{'!' if excited else '.'}"

    schemas = reg.get_schemas()
    assert len(schemas) == 1
    assert schemas[0]["type"] == "function"
    fn_schema = schemas[0]["function"]
    assert fn_schema["name"] == "greet"
    assert fn_schema["parameters"]["required"] == ["name"]
    assert fn_schema["parameters"]["properties"]["excited"]["type"] == "boolean"

    assert reg.dispatch("greet", {"name": "Anbu", "excited": True}) == "Hello Anbu!"
    assert reg.dispatch("greet", '{"name": "Nila"}') == "Hello Nila."


def test_registry_unknown_tool_and_exception_return_error_string() -> None:
    """Unknown tool names and tool exceptions return error strings cleanly."""
    reg = ToolRegistry()

    @tool(name="boom", description="Always fails.", params={}, registry=reg)
    def boom() -> str:
        raise RuntimeError("kaboom")

    unknown = reg.dispatch("does_not_exist", {})
    assert "Unknown tool" in unknown

    failed = reg.dispatch("boom", {})
    assert "kaboom" in failed
