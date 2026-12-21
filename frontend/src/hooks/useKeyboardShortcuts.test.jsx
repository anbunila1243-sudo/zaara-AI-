import { useRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useKeyboardShortcuts } from "./useKeyboardShortcuts";

function ShortcutHarness({ onClearInput, onRequestClear }) {
  const inputRef = useRef(null);
  useKeyboardShortcuts({ inputRef, onClearInput, onRequestClear });
  return <input ref={inputRef} aria-label="Shortcut input" />;
}

describe("useKeyboardShortcuts", () => {
  it("focuses on Ctrl+K, triggers clear on Ctrl+L, and clears/blurs on Escape", () => {
    const onClearInput = vi.fn();
    const onRequestClear = vi.fn();
    render(
      <ShortcutHarness
        onClearInput={onClearInput}
        onRequestClear={onRequestClear}
      />,
    );

    const input = screen.getByLabelText("Shortcut input");

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(document.activeElement).toBe(input);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClearInput).toHaveBeenCalledTimes(1);
    expect(document.activeElement).not.toBe(input);

    fireEvent.keyDown(window, { key: "l", ctrlKey: true });
    expect(onRequestClear).toHaveBeenCalledTimes(1);
  });

  it("cleans up the window keydown listener on unmount", () => {
    const onClearInput = vi.fn();
    const onRequestClear = vi.fn();
    const { unmount } = render(
      <ShortcutHarness
        onClearInput={onClearInput}
        onRequestClear={onRequestClear}
      />,
    );

    unmount();
    fireEvent.keyDown(window, { key: "l", ctrlKey: true });
    expect(onRequestClear).not.toHaveBeenCalled();
  });
});
