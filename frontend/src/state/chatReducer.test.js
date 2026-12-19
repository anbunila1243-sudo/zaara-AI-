import { describe, expect, it } from "vitest";
import {
  CHAT_ACTIONS,
  chatReducer,
  createInitialChatState,
} from "./chatReducer";

describe("chatReducer", () => {
  it("adds a user message and tracks lastUserText", () => {
    const initial = createInitialChatState();
    const next = chatReducer(initial, {
      type: CHAT_ACTIONS.USER_MESSAGE,
      id: "u1",
      text: "  Vanakkam Jarvis  ",
      createdAt: 1000,
    });

    expect(next.messages).toEqual([
      {
        id: "u1",
        role: "user",
        text: "Vanakkam Jarvis",
        createdAt: 1000,
        status: "sent",
      },
    ]);
    expect(next.lastUserText).toBe("Vanakkam Jarvis");
  });

  it("adds an assistant reply message", () => {
    const initial = createInitialChatState();
    const next = chatReducer(initial, {
      type: CHAT_ACTIONS.REPLY,
      id: "a1",
      text: "Vanakkam!",
      createdAt: 2000,
    });

    expect(next.messages).toEqual([
      {
        id: "a1",
        role: "assistant",
        text: "Vanakkam!",
        createdAt: 2000,
        status: "sent",
      },
    ]);
  });

  it("updates assistant status on STATE_CHANGE", () => {
    const initial = createInitialChatState();
    const thinking = chatReducer(initial, {
      type: CHAT_ACTIONS.STATE_CHANGE,
      status: "thinking",
    });
    expect(thinking.status).toBe("thinking");

    const idle = chatReducer(thinking, {
      type: CHAT_ACTIONS.STATE_CHANGE,
      status: "idle",
    });
    expect(idle.status).toBe("idle");
  });

  it("appends tool call entries on TOOL_CALL", () => {
    const initial = createInitialChatState();
    const next = chatReducer(initial, {
      type: CHAT_ACTIONS.TOOL_CALL,
      id: "t1",
      name: "get_weather",
      result: "32C Sunny",
      createdAt: 3000,
    });

    expect(next.toolCalls).toEqual([
      {
        id: "t1",
        name: "get_weather",
        result: "32C Sunny",
        createdAt: 3000,
      },
    ]);
  });

  it("appends error messages on ERROR", () => {
    const initial = createInitialChatState();
    const next = chatReducer(initial, {
      type: CHAT_ACTIONS.ERROR,
      id: "e1",
      text: "Backend timeout",
      createdAt: 4000,
    });

    expect(next.messages).toEqual([
      {
        id: "e1",
        role: "error",
        text: "Backend timeout",
        createdAt: 4000,
        status: "error",
      },
    ]);
  });

  it("clears messages, toolCalls, and lastUserText on CLEAR", () => {
    const populated = {
      messages: [
        { id: "u1", role: "user", text: "Hi", createdAt: 1, status: "sent" },
      ],
      toolCalls: [
        { id: "t1", name: "get_time", result: "3:05 PM", createdAt: 2 },
      ],
      status: "idle",
      lastUserText: "Hi",
    };

    const cleared = chatReducer(populated, { type: CHAT_ACTIONS.CLEAR });
    expect(cleared.messages).toEqual([]);
    expect(cleared.toolCalls).toEqual([]);
    expect(cleared.lastUserText).toBe("");
  });

  it("removes trailing error messages and restores user status on RETRY", () => {
    const failedState = {
      messages: [
        {
          id: "u1",
          role: "user",
          text: "Chennai weather",
          createdAt: 1,
          status: "error",
        },
        {
          id: "e1",
          role: "error",
          text: "Network failure",
          createdAt: 2,
          status: "error",
        },
      ],
      toolCalls: [],
      status: "idle",
      lastUserText: "Chennai weather",
    };

    const retried = chatReducer(failedState, { type: CHAT_ACTIONS.RETRY });
    expect(retried.messages).toEqual([
      {
        id: "u1",
        role: "user",
        text: "Chennai weather",
        createdAt: 1,
        status: "sent",
      },
    ]);
  });
});
