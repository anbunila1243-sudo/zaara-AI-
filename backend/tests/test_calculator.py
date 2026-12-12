"""Tests for safe AST calculator tool."""

from __future__ import annotations

import pytest

from tools.calculator import calculate


@pytest.mark.parametrize(
    ("expr", "expected"),
    [
        ("2 + 3 * 4", "14"),
        ("(2 + 3) * 4", "20"),
        ("-5 + 12", "7"),
        ("10 / 4", "2.5"),
        ("2 ** 10", "1024"),
        ("17 % 5", "2"),
        ("-(3 + 4) * -2", "14"),
    ],
)
def test_calculate_valid_expressions(expr: str, expected: str) -> None:
    """Valid arithmetic expressions evaluate accurately."""
    assert calculate(expr) == expected


@pytest.mark.parametrize(
    "malicious_expr",
    [
        "__import__('os')",
        "open('x')",
        "().__class__",
        "__import__('os').system('calc')",
        "[x for x in range(3)]",
        "True + 1",
        "2 ** 5000",
        "1 / 0",
        "5 % 0",
        "",
    ],
)
def test_calculate_rejects_malicious_and_invalid_inputs(malicious_expr: str) -> None:
    """Malicious payloads, non-arithmetic AST nodes, and invalid math raise ValueError."""
    with pytest.raises(ValueError):
        calculate(malicious_expr)
