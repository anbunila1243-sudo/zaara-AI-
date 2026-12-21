import { useCallback, useEffect, useRef, useState } from "react";
import { getDefaultWsUrl } from "../lib/backendConfig";

export { getDefaultWsUrl };

const RECONNECT_DELAY_MS = 2000;

function formatTimestamp() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function useJarvisSocket(url = getDefaultWsUrl()) {
  const [connected, setConnected] = useState(false);
  const [assistantState, setAssistantState] = useState("idle");
  const [messages, setMessages] = useState([]);
  const [toolCalls, setToolCalls] = useState([]);

  const wsRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const idCounterRef = useRef(0);

  const nextId = useCallback((prefix) => {
    idCounterRef.current += 1;
    return `${prefix}-${idCounterRef.current}`;
  }, []);

  useEffect(() => {
    let cancelled = false;

    const clearReconnectTimer = () => {
      if (reconnectTimerRef.current !== null) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
    };

    const connect = () => {
      if (cancelled) {
        return;
      }
      clearReconnectTimer();

      const socket = new WebSocket(url);
      wsRef.current = socket;

      socket.onopen = () => {
        if (cancelled) {
          socket.close();
          return;
        }
        setConnected(true);
      };

      socket.onmessage = (event) => {
        if (cancelled) {
          return;
        }

        let payload;
        try {
          payload = JSON.parse(event.data);
        } catch {
          return;
        }

        if (!payload || typeof payload !== "object") {
          return;
        }

        if (payload.type === "state" && typeof payload.value === "string") {
          setAssistantState(payload.value);
          return;
        }

        if (payload.type === "reply" && typeof payload.text === "string") {
          setMessages((prev) => [
            ...prev,
            {
              id: nextId("msg"),
              role: "assistant",
              text: payload.text,
              timestamp: formatTimestamp(),
            },
          ]);
          return;
        }

        if (payload.type === "tool_call") {
          setToolCalls((prev) => [
            ...prev,
            {
              id: nextId("tool"),
              name: typeof payload.name === "string" ? payload.name : "unknown",
              result:
                payload.result === undefined || payload.result === null
                  ? ""
                  : String(payload.result),
              timestamp: formatTimestamp(),
            },
          ]);
          return;
        }

        if (payload.type === "error" && typeof payload.message === "string") {
          setMessages((prev) => [
            ...prev,
            {
              id: nextId("err"),
              role: "error",
              text: payload.message,
              timestamp: formatTimestamp(),
            },
          ]);
        }
      };

      socket.onclose = () => {
        if (cancelled || wsRef.current !== socket) {
          return;
        }
        wsRef.current = null;
        setConnected(false);
        setAssistantState("idle");

        clearReconnectTimer();
        reconnectTimerRef.current = setTimeout(connect, RECONNECT_DELAY_MS);
      };

      socket.onerror = () => {
        // onclose handles state reset and 2s reconnect scheduling.
      };
    };

    connect();

    return () => {
      cancelled = true;
      clearReconnectTimer();
      const socket = wsRef.current;
      wsRef.current = null;
      if (socket) {
        socket.close();
      }
    };
  }, [url, nextId]);

  const sendUserText = useCallback(
    (rawText) => {
      const text = rawText.trim();
      const socket = wsRef.current;
      if (!text || !socket || socket.readyState !== WebSocket.OPEN) {
        return false;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: nextId("msg"),
          role: "user",
          text,
          timestamp: formatTimestamp(),
        },
      ]);

      socket.send(
        JSON.stringify({
          type: "user_text",
          text,
        })
      );
      return true;
    },
    [nextId]
  );

  return {
    connected,
    assistantState,
    messages,
    toolCalls,
    sendUserText,
  };
}
