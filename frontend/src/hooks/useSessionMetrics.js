import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Tracks browser-measured WebSocket session uptime and send-to-reply latency.
 */
export function useSessionMetrics({ connected, messages }) {
  const [connectedAt, setConnectedAt] = useState(() =>
    connected ? Date.now() : null,
  );
  const [lastReplyMs, setLastReplyMs] = useState(null);

  const prevConnectedRef = useRef(connected);
  const pendingSendAtRef = useRef(null);
  const seenAssistantCountRef = useRef(0);

  useEffect(() => {
    if (connected && !prevConnectedRef.current) {
      setConnectedAt(Date.now());
    } else if (!connected && prevConnectedRef.current) {
      setConnectedAt(null);
      pendingSendAtRef.current = null;
    }
    prevConnectedRef.current = connected;
  }, [connected]);

  const markSend = useCallback(() => {
    pendingSendAtRef.current = Date.now();
  }, []);

  useEffect(() => {
    const assistantMessages = messages.filter(
      (msg) => msg.role === "assistant",
    );
    const errorCount = messages.filter((msg) => msg.role === "error").length;

    if (assistantMessages.length > seenAssistantCountRef.current) {
      seenAssistantCountRef.current = assistantMessages.length;
      if (pendingSendAtRef.current !== null) {
        setLastReplyMs(Math.max(0, Date.now() - pendingSendAtRef.current));
        pendingSendAtRef.current = null;
      }
    } else if (assistantMessages.length === 0 && messages.length === 0) {
      seenAssistantCountRef.current = 0;
      pendingSendAtRef.current = null;
    }

    const latest = messages[messages.length - 1];
    if (errorCount > 0 && latest?.role === "error") {
      pendingSendAtRef.current = null;
    }
  }, [messages]);

  return {
    connectedAt,
    lastReplyMs,
    markSend,
  };
}
