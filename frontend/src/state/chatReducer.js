export const CHAT_ACTIONS = {
  USER_MESSAGE: "USER_MESSAGE",
  REPLY: "REPLY",
  STATE_CHANGE: "STATE_CHANGE",
  TOOL_CALL: "TOOL_CALL",
  ERROR: "ERROR",
  CLEAR: "CLEAR",
  RETRY: "RETRY",
};

let fallbackIdCounter = 0;

function nextId(prefix) {
  fallbackIdCounter += 1;
  return `${prefix}-${fallbackIdCounter}`;
}

export function createInitialChatState() {
  return {
    messages: [],
    toolCalls: [],
    status: "idle",
    lastUserText: "",
  };
}

export const initialChatState = createInitialChatState();

export function chatReducer(state, action) {
  switch (action.type) {
    case CHAT_ACTIONS.USER_MESSAGE: {
      const text = typeof action.text === "string" ? action.text.trim() : "";
      if (!text) {
        return state;
      }
      const message = {
        id: action.id || nextId("user"),
        role: "user",
        text,
        createdAt: action.createdAt ?? Date.now(),
        status: action.status || "sent",
      };
      return {
        ...state,
        messages: [...state.messages, message],
        lastUserText: text,
      };
    }

    case CHAT_ACTIONS.REPLY: {
      const text = typeof action.text === "string" ? action.text : "";
      const message = {
        id: action.id || nextId("assistant"),
        role: "assistant",
        text,
        createdAt: action.createdAt ?? Date.now(),
        status: action.status || "sent",
      };
      return {
        ...state,
        messages: [...state.messages, message],
      };
    }

    case CHAT_ACTIONS.STATE_CHANGE: {
      const nextStatus = action.status || "idle";
      if (nextStatus === state.status) {
        return state;
      }
      return {
        ...state,
        status: nextStatus,
      };
    }

    case CHAT_ACTIONS.TOOL_CALL: {
      const entry = {
        id: action.id || nextId("tool"),
        name: typeof action.name === "string" ? action.name : "unknown",
        result:
          action.result === undefined || action.result === null
            ? ""
            : String(action.result),
        createdAt: action.createdAt ?? Date.now(),
      };
      return {
        ...state,
        toolCalls: [...state.toolCalls, entry],
      };
    }

    case CHAT_ACTIONS.ERROR: {
      const text = typeof action.text === "string" ? action.text : "Unexpected error.";
      const message = {
        id: action.id || nextId("error"),
        role: "error",
        text,
        createdAt: action.createdAt ?? Date.now(),
        status: "error",
      };
      return {
        ...state,
        messages: [...state.messages, message],
      };
    }

    case CHAT_ACTIONS.CLEAR: {
      return {
        ...state,
        messages: [],
        toolCalls: [],
        lastUserText: "",
      };
    }

    case CHAT_ACTIONS.RETRY: {
      const lastUser = [...state.messages]
        .reverse()
        .find((item) => item.role === "user");
      const retryText = lastUser?.text || state.lastUserText;
      if (!retryText) {
        return state;
      }

      const nextMessages = [...state.messages];
      if (action.errorId) {
        const idx = nextMessages.findIndex((item) => item.id === action.errorId);
        if (idx !== -1) {
          nextMessages.splice(idx, 1);
        }
      } else {
        while (
          nextMessages.length > 0 &&
          nextMessages[nextMessages.length - 1].role === "error"
        ) {
          nextMessages.pop();
        }
      }

      const updatedMessages = nextMessages.map((item) =>
        item.role === "user" && item.status === "error"
          ? { ...item, status: "sent" }
          : item
      );

      if (!updatedMessages.some((item) => item.role === "user")) {
        updatedMessages.push({
          id: action.id || nextId("user"),
          role: "user",
          text: retryText,
          createdAt: action.createdAt ?? Date.now(),
          status: "sent",
        });
      }

      return {
        ...state,
        messages: updatedMessages,
        lastUserText: retryText,
      };
    }

    default:
      return state;
  }
}
