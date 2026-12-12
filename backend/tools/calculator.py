"""Safe AST-based arithmetic calculator tool (never uses eval or exec)."""

from __future__ import annotations

import ast
import logging
import operator
from typing import Callable

from tools.registry import tool

logger = logging.getLogger(__name__)

_BINARY_OPS: dict[type[ast.operator], Callable[[float, float], float]] = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.Pow: operator.pow,
    ast.Mod: operator.mod,
}

_UNARY_OPS: dict[type[ast.unaryop], Callable[[float], float]] = {
    ast.UAdd: operator.pos,
    ast.USub: operator.neg,
}

_MAX_EXPRESSION_LENGTH = 200
_MAX_EXPONENT_ABS = 1000.0


def _eval_node(node: ast.AST) -> float:
    """Recursively evaluate an allowed arithmetic AST node."""
    if isinstance(node, ast.Expression):
        return _eval_node(node.body)

    if isinstance(node, ast.Constant):
        if isinstance(node.value, bool) or not isinstance(node.value, (int, float)):
            raise ValueError(f"Unsupported constant: {node.value!r}")
        return float(node.value)

    if isinstance(node, ast.UnaryOp):
        op_fn = _UNARY_OPS.get(type(node.op))
        if op_fn is None:
            raise ValueError(f"Unsupported unary operator: {type(node.op).__name__}")
        return op_fn(_eval_node(node.operand))

    if isinstance(node, ast.BinOp):
        op_fn = _BINARY_OPS.get(type(node.op))
        if op_fn is None:
            raise ValueError(f"Unsupported binary operator: {type(node.op).__name__}")
        left = _eval_node(node.left)
        right = _eval_node(node.right)
        if isinstance(node.op, (ast.Div, ast.Mod)) and right == 0:
            raise ValueError("Division by zero is not allowed.")
        if isinstance(node.op, ast.Pow) and abs(right) > _MAX_EXPONENT_ABS:
            raise ValueError("Exponent is too large.")
        return op_fn(left, right)

    raise ValueError(f"Disallowed expression element: {type(node).__name__}")


def _format_number(value: float) -> str:
    """Format numeric output cleanly for speech and display."""
    if value.is_integer():
        return str(int(value))
    return f"{value:.10g}"


@tool(
    name="calculate",
    description=(
        "Safely evaluate an arithmetic expression supporting +, -, *, /, **, %, "
        "parentheses, and unary minus."
    ),
    params={
        "expression": {
            "type": "string",
            "description": "Arithmetic expression to evaluate, e.g. '(12 + 8) * 3'.",
            "required": True,
        }
    },
)
def calculate(expression: str) -> str:
    """Safely evaluate an arithmetic expression via Python AST."""
    cleaned = expression.strip()
    if not cleaned:
        raise ValueError("Expression cannot be empty.")
    if len(cleaned) > _MAX_EXPRESSION_LENGTH:
        raise ValueError("Expression is too long.")

    try:
        tree = ast.parse(cleaned, mode="eval")
    except SyntaxError as exc:
        raise ValueError(f"Invalid arithmetic syntax: {exc.msg}") from exc

    result = _eval_node(tree)
    formatted = _format_number(result)
    logger.debug("calculate(%r) -> %s", cleaned, formatted)
    return formatted
