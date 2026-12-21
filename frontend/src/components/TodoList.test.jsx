import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TodoList } from "./TodoList";

function TodoHarness() {
  const [todos, setTodos] = useState([
    { id: 1, text: "Buy coffee", done: false },
  ]);

  const handleAdd = (text) => {
    setTodos((prev) => [{ id: prev.length + 10, text, done: false }, ...prev]);
  };

  const handleToggle = (item) => {
    setTodos((prev) =>
      prev.map((t) => (t.id === item.id ? { ...t, done: !t.done } : t)),
    );
  };

  return (
    <TodoList todos={todos} onAdd={handleAdd} onToggle={handleToggle} />
  );
}

describe("TodoList", () => {
  it("adds a new todo item and toggles completion state", () => {
    render(<TodoHarness />);

    const input = screen.getByLabelText("New todo");
    fireEvent.change(input, { target: { value: "Review PR" } });
    fireEvent.click(screen.getByRole("button", { name: "Add todo" }));

    expect(screen.getByText("Review PR")).toBeInTheDocument();
    expect(input).toHaveValue("");

    const toggle = screen.getByRole("checkbox", { name: "Toggle Review PR" });
    expect(toggle).not.toBeChecked();

    fireEvent.click(toggle);
    expect(toggle).toBeChecked();
    expect(screen.getByText("Review PR")).toHaveClass("line-through");
  });
});
