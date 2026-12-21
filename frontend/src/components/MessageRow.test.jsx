import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MessageRow } from "./MessageRow";

describe("MessageRow", () => {
  const originalFetch = globalThis.fetch;
  const originalAudio = globalThis.Audio;
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  afterEach(() => {
    vi.useRealTimers();
    globalThis.fetch = originalFetch;
    globalThis.Audio = originalAudio;
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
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

  it("shows loading state on speaker icon while fetching /api/tts", async () => {
    let resolveFetch;
    globalThis.fetch = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        }),
    );

    const play = vi.fn().mockResolvedValue(undefined);
    globalThis.Audio = function MockAudio() {
      return { play, pause: vi.fn(), onended: null, onerror: null };
    };
    URL.createObjectURL = vi.fn(() => "blob:loading-test");
    URL.revokeObjectURL = vi.fn();

    render(
      <MessageRow
        message={{
          id: "a2",
          role: "assistant",
          text: "Hello Zaara",
          createdAt: Date.now(),
          status: "sent",
        }}
        canRetry={true}
      />
    );

    const speakBtn = screen.getByRole("button", { name: "Speak reply" });
    expect(speakBtn).toHaveAttribute("aria-busy", "false");
    expect(speakBtn).not.toBeDisabled();

    fireEvent.click(speakBtn);
    expect(speakBtn).toHaveAttribute("aria-busy", "true");
    expect(speakBtn).toBeDisabled();

    await act(async () => {
      resolveFetch({
        ok: true,
        blob: () => Promise.resolve(new Blob(["mp3"], { type: "audio/mpeg" })),
      });
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(speakBtn).toHaveAttribute("aria-busy", "false");
    expect(speakBtn).not.toBeDisabled();
  });
});
