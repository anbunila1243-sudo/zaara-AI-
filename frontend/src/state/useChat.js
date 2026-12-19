import { useCallback, useEffect, useReducer, useRef } from "react";
import { useJarvisSocket } from "../hooks/useJarvisSocket";
import {
  CHAT_ACTIONS,
  chatReducer,
  createInitialChatState,
} from "./chatReducer";

export function useChat(wsUrl) {
  const {
    connected,
    assistantState,
    messages: socketMessages,
    toolCalls: socketToolCalls,
    sendUserText,
  } = useJarvisSocket(wsUrl);

  const [state, dispatch] = useReducer(
    chatReducer,
    undefined,
    createInitialChatState
  );

  const syncedMsgCountRef = useRef(0);
  const syncedToolCountRef = useRef(0);
  const pendingEchoQueueRef = useRef([]);

  useEffect(() => {
    dispatch({
      type: CHAT_ACTIONS.STATE_CHANGE,
      status: assistantState || "idle",
    });
  }, [assistantState]);

  useEffect(() => {
    if (socketMessages.length < syncedMsgCountRef.current) {
      syncedMsgCountRef.current = 0;
    }

    for (let i = syncedMsgCountRef.current; i < socketMessages.length; i += 1) {
      const msg = socketMessages[i];
      if (!msg) {
        continue;
      }

      const createdAt = msg.createdAt ?? Date.now();
      if (msg.role === "user") {
        const trimmed = typeof msg.text === "string" ? msg.text.trim() : "";
        if (
          pendingEchoQueueRef.current.length > 0 &&
          pendingEchoQueueRef.current[0] === trimmed
        ) {
          pendingEchoQueueRef.current.shift();
          continue;
        }
        dispatch({
          type: CHAT_ACTIONS.USER_MESSAGE,
          id: msg.id,
          text: msg.text,
          createdAt,
          status: msg.status || "sent",
        });
      } else if (msg.role === "assistant") {
        dispatch({
          type: CHAT_ACTIONS.REPLY,
          id: msg.id,
          text: msg.text,
          createdAt,
          status: msg.status || "sent",
        });
      } else if (msg.role === "error") {
        dispatch({
          type: CHAT_ACTIONS.ERROR,
          id: msg.id,
          text: msg.text,
          createdAt,
        });
      }
    }

    syncedMsgCountRef.current = socketMessages.length;
  }, [socketMessages]);

  useEffect(() => {
    if (socketToolCalls.length < syncedToolCountRef.current) {
      syncedToolCountRef.current = 0;
    }

    for (let i = syncedToolCountRef.current; i < socketToolCalls.length; i += 1) {
      const entry = socketToolCalls[i];
      if (!entry) {
        continue;
      }
      dispatch({
        type: CHAT_ACTIONS.TOOL_CALL,
        id: entry.id,
        name: entry.name,
        result: entry.result,
        createdAt: entry.createdAt ?? Date.now(),
      });
    }

    syncedToolCountRef.current = socketToolCalls.length;
  }, [socketToolCalls]);

  const send = useCallback(
    (rawText) => {
      const text = typeof rawText === "string" ? rawText.trim() : "";
      if (!text) {
        return false;
      }

      const sent = sendUserText(text);
      if (!sent) {
        return false;
      }

      pendingEchoQueueRef.current.push(text);
      dispatch({
        type: CHAT_ACTIONS.USER_MESSAGE,
        text,
        createdAt: Date.now(),
        status: "sent",
      });
      return true;
    },
    [sendUserText]
  );

  const retryLast = useCallback(
    (errorId) => {
      const lastUser = [...state.messages]
        .reverse()
        .find((item) => item.role === "user");
      const text = lastUser?.text || state.lastUserText;
      if (!text) {
        return false;
      }

      const sent = sendUserText(text);
      if (!sent) {
        return false;
      }

      pendingEchoQueueRef.current.push(text);
      dispatch({
        type: CHAT_ACTIONS.RETRY,
        errorId,
        createdAt: Date.now(),
      });
      return true;
    },
    [state.messages, state.lastUserText, sendUserText]
  );

  const clear = useCallback(() => {
    pendingEchoQueueRef.current = [];
    dispatch({ type: CHAT_ACTIONS.CLEAR });
  }, []);

  return {
    messages: state.messages,
    status: state.status,
    toolCalls: state.toolCalls,
    connected,
    send,
    retryLast,
    clear,
  };
}
