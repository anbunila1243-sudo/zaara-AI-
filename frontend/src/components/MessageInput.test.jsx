import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MessageInput } from "./MessageInput";

describe("MessageInput", () => {
  it("sends on Enter and clears input, while Shift+Enter adds a newline without sending", () => {
    const onSend = vi.fn(() => true);
    render(<MessageInput connected={true} thinking={false} onSend={onSend} />);

    const input = screen.getByPlaceholderText("Ask Jarvis anything...");

    fireEvent.change(input, { target: { value: "Line 1" } });
    fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
    expect(onSend).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: "Line 1\nLine 2" } });
    fireEvent.keyDown(input, { key: "Enter", shiftKey: false });
    expect(onSend).toHaveBeenCalledWith("Line 1\nLine 2");
    expect(input).toHaveValue("");
  });

  it("disables Send while thinking or disconnected and shows reason helper text", () => {
    const onSend = vi.fn(() => true);
    const { rerender } = render(
      <MessageInput connected={true} thinking={true} onSend={onSend} />
    );

    const input = screen.getByPlaceholderText("Ask Jarvis anything...");
    const sendButton = screen.getByRole("button", { name: "Send message" });

    fireEvent.change(input, { target: { value: "Hello" } });
    expect(sendButton).toBeDisabled();
    expect(
      screen.getByText("Jarvis is thinking — wait for the reply to finish.")
    ).toBeInTheDocument();

    fireEvent.keyDown(input, { key: "Enter", shiftKey: false });
    expect(onSend).not.toHaveBeenCalled();

    rerender(<MessageInput connected={false} thinking={false} onSend={onSend} />);
    expect(sendButton).toBeDisabled();
    expect(
      screen.getByText("Disconnected — waiting to reconnect before sending.")
    ).toBeInTheDocument();
  });

  it("supports Ctrl+K focus, Esc clear/blur, and Ctrl+L clear trigger", () => {
    const onRequestClear = vi.fn();
    render(
      <MessageInput
        connected={true}
        thinking={false}
        onSend={vi.fn(() => true)}
        onRequestClear={onRequestClear}
      />
    );

    const input = screen.getByPlaceholderText("Ask Jarvis anything...");
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(document.activeElement).toBe(input);

    fireEvent.change(input, { target: { value: "Draft" } });
    fireEvent.keyDown(input, { key: "Escape" });
    expect(input).toHaveValue("");
    expect(document.activeElement).not.toBe(input);

    fireEvent.keyDown(window, { key: "l", ctrlKey: true });
    expect(onRequestClear).toHaveBeenCalledTimes(1);
  });
});
