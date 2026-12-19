import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useChat } from "./useChat";

const mockSendUserText = vi.fn();
let socketState;

vi.mock("../hooks/useJarvisSocket", () => ({
  useJarvisSocket: () => socketState,
}));

describe("useChat", () => {
  beforeEach(() => {
    mockSendUserText.mockReset();
    mockSendUserText.mockReturnValue(true);
    socketState = {
      connected: true,
      assistantState: "idle",
      messages: [],
      toolCalls: [],
      sendUserText: mockSendUserText,
    };
  });

  it("sends user text without duplicating the socket user echo and syncs replies/tools", () => {
    const { result, rerender } = renderHook(() => useChat());

    act(() => {
      expect(result.current.send("en peru enna?")).toBe(true);
    });

    expect(mockSendUserText).toHaveBeenCalledWith("en peru enna?");
    expect(result.current.messages).toHaveLength(1);
    expect(result.current.messages[0]).toMatchObject({
      role: "user",
      text: "en peru enna?",
      status: "sent",
    });

    // Simulate useJarvisSocket updating with user echo, tool call, thinking -> reply -> idle.
    socketState = {
      ...socketState,
      assistantState: "thinking",
      messages: [{ id: "sock-1", role: "user", text: "en peru enna?" }],
      toolCalls: [{ id: "tool-1", name: "recall_memory", result: "Anbu" }],
    };
    rerender();

    expect(result.current.status).toBe("thinking");
    expect(result.current.messages).toHaveLength(1);
    expect(result.current.toolCalls).toHaveLength(1);
    expect(result.current.toolCalls[0]).toMatchObject({
      name: "recall_memory",
      result: "Anbu",
    });

    socketState = {
      ...socketState,
      assistantState: "idle",
      messages: [
        { id: "sock-1", role: "user", text: "en peru enna?" },
        { id: "sock-2", role: "assistant", text: "Your name is Anbu." },
      ],
    };
    rerender();

    expect(result.current.status).toBe("idle");
    expect(result.current.messages).toHaveLength(2);
    expect(result.current.messages[1]).toMatchObject({
      role: "assistant",
      text: "Your name is Anbu.",
    });
  });

  it("supports retryLast after an error and clear resets state", () => {
    const { result, rerender } = renderHook(() => useChat());

    act(() => {
      result.current.send("time enna?");
    });

    socketState = {
      ...socketState,
      messages: [
        { id: "sock-1", role: "user", text: "time enna?" },
        { id: "sock-err", role: "error", text: "Socket error" },
      ],
    };
    rerender();

    expect(result.current.messages.some((m) => m.role === "error")).toBe(true);

    act(() => {
      expect(result.current.retryLast()).toBe(true);
    });

    expect(mockSendUserText).toHaveBeenCalledTimes(2);
    expect(mockSendUserText).toHaveBeenLastCalledWith("time enna?");
    expect(result.current.messages.some((m) => m.role === "error")).toBe(false);

    act(() => {
      result.current.clear();
    });

    expect(result.current.messages).toEqual([]);
    expect(result.current.toolCalls).toEqual([]);
  });
});
