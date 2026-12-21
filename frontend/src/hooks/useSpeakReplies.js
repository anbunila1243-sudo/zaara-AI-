import { useEffect, useRef } from "react";
import { speakText, stopSpeech } from "../lib/speechLang";

export function useSpeakReplies(messages, enabled) {
  const seenAssistantIdsRef = useRef(new Set());
  const initializedRef = useRef(false);

  useEffect(() => {
    if (!initializedRef.current) {
      for (const msg of messages) {
        if (msg.role === "assistant") {
          seenAssistantIdsRef.current.add(msg.id);
        }
      }
      initializedRef.current = true;
      return;
    }

    const latestAssistant = [...messages]
      .reverse()
      .find((msg) => msg.role === "assistant");
    if (!latestAssistant || seenAssistantIdsRef.current.has(latestAssistant.id)) {
      return;
    }
    seenAssistantIdsRef.current.add(latestAssistant.id);

    if (!enabled) {
      return;
    }
    speakText(latestAssistant.text);
  }, [messages, enabled]);

  useEffect(() => {
    if (!enabled) {
      stopSpeech();
    }
  }, [enabled]);

  useEffect(() => stopSpeech, []);
}
