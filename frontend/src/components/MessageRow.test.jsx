import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MessageRow } from "./MessageRow";

describe("MessageRow", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("copies assistant reply text and shows Copied for 1.5s", async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    render(
      <MessageRow
        message={{
          id: "a1",
          role: "assistant",
          text: "**Hello** [link](https://example.com)",
          createdAt: Date.now(),
          status: "sent",
        }}
        canRetry={true}
      />
    );

    const link = screen.getByRole("link", { name: "link" });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");

    const copyBtn = screen.getByRole("button", { name: "Copy reply" });
    await act(async () => {
      fireEvent.click(copyBtn);
      await Promise.resolve();
    });

    expect(writeText).toHaveBeenCalledWith(
      "**Hello** [link](https://example.com)"
    );
    expect(screen.getByRole("button", { name: "Copied reply" })).toHaveTextContent(
      "Copied"
    );

    act(() => {
      vi.advanceTimersByTime(1500);
    });

    expect(screen.getByRole("button", { name: "Copy reply" })).toHaveTextContent(
      "Copy"
    );
  });

  it("renders a Retry button on error messages", () => {
    const onRetry = vi.fn();
    render(
      <MessageRow
        message={{
          id: "e1",
          role: "error",
          text: "Connection failed",
          createdAt: Date.now(),
          status: "error",
        }}
        canRetry={true}
        onRetry={onRetry}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Retry last message" }));
    expect(onRetry).toHaveBeenCalledWith("e1");
  });
});
