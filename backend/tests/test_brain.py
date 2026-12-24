"""Tests for Groq brain tool-calling loop and CLI --text mode."""

from __future__ import annotations

from types import SimpleNamespace

from brain import Brain
from config import Settings
from main import run_text_loop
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
        if idx < len(self._responses):
            return self._responses[idx]
        return self._responses[-1]


class _FakeGroqClient:
    def __init__(self, responses: list) -> None:
        self.completions = _FakeCompletions(responses)
        self.chat = SimpleNamespace(completions=self.completions)


def test_brain_executes_tool_call_then_returns_final_answer() -> None:
    """Mock Groq client triggers one tool call and then produces final text reply."""
    reg = ToolRegistry()

    @tool(
        name="add_nums",
        description="Add two numbers.",
        params={"a": {"type": "integer"}, "b": {"type": "integer"}},
        registry=reg,
    )
    def add_nums(a: int, b: int) -> str:
        return str(a + b)

    client = _FakeGroqClient(
        [
            _make_response(
                tool_calls=[_make_tool_call("call_1", "add_nums", '{"a": 20, "b": 22}')]
            ),
            _make_response(content="The total is 42."),
        ]
    )

    brain = Brain(Settings(groq_api_key="test-key"), client=client, registry=reg)
    reply = brain.run_turn([{"role": "user", "content": "What is 20 plus 22?"}])

    assert reply == "The total is 42."
    assert len(client.completions.calls) == 2
    second_call_messages = client.completions.calls[1]["messages"]
    tool_msgs = [m for m in second_call_messages if m.get("role") == "tool"]
    assert len(tool_msgs) == 1
    assert tool_msgs[0]["content"] == "42"


def test_brain_returns_tool_exception_to_model_without_crashing() -> None:
    """When a tool raises an exception, its error message is passed back to the LLM."""
    reg = ToolRegistry()

    @tool(name="fail_tool", description="Fails.", params={}, registry=reg)
    def fail_tool() -> str:
        raise ValueError("bad input value")

    client = _FakeGroqClient(
        [
            _make_response(tool_calls=[_make_tool_call("call_err", "fail_tool", "{}")]),
            _make_response(content="Sorry, that input was invalid."),
        ]
    )

    brain = Brain(Settings(groq_api_key="test-key"), client=client, registry=reg)
    reply = brain.run_turn([{"role": "user", "content": "Run fail tool"}])

    assert reply == "Sorry, that input was invalid."
    tool_msgs = [m for m in client.completions.calls[1]["messages"] if m.get("role") == "tool"]
    assert "bad input value" in tool_msgs[0]["content"]


def test_brain_stops_at_max_five_iterations() -> None:
    """Tool-calling loop stops after 5 tool iterations and makes one final call with tools=None."""
    reg = ToolRegistry()

    @tool(name="ping", description="Ping.", params={}, registry=reg)
    def ping() -> str:
        return "pong"

    looping_response = _make_response(
        tool_calls=[_make_tool_call("call_loop", "ping", "{}")]
    )
    final_response = _make_response(content="Final answer from existing results.")
    client = _FakeGroqClient([looping_response] * 5 + [final_response])

    brain = Brain(
        Settings(groq_api_key="test-key", max_tool_iterations=5),
        client=client,
        registry=reg,
    )
    reply = brain.run_turn([{"role": "user", "content": "Loop forever"}])

    assert len(client.completions.calls) == 6
    tool_enabled_calls = [
        call for call in client.completions.calls if call.get("tools") is not None
    ]
    no_tool_calls = [
        call for call in client.completions.calls if call.get("tools") is None
    ]
    assert len(tool_enabled_calls) == 5
    assert len(tool_enabled_calls) <= 5
    assert len(no_tool_calls) == 1
    assert client.completions.calls[-1].get("tools") is None
    assert "Do not call any more tools." in no_tool_calls[0]["messages"][-1]["content"]
    assert reply == "Final answer from existing results."


def test_cli_text_loop() -> None:
    """--text loop sends user input to brain.run_turn and exits cleanly on 'bye'."""
    prompts = iter(["Hello Zaara", "bye"])
    outputs: list[str] = []

    class _StubBrain:
        def run_turn(self, history: list[dict]) -> str:
            return f"Reply to: {history[-1]['content']}"

    code = run_text_loop(
        Settings(),
        brain=_StubBrain(),  # type: ignore[arg-type]
        input_fn=lambda _: next(prompts),
        output_fn=outputs.append,
    )

    assert code == 0
    assert any("Zaara: Reply to: Hello Zaara" in line for line in outputs)
    assert outputs[-1] == "Goodbye!"
