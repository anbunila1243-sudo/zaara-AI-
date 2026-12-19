import { useEffect, useState } from "react";

export function TypingIndicator() {
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    const startMs = Date.now();
    const intervalId = setInterval(() => {
      setElapsedSec((Date.now() - startMs) / 1000);
    }, 100);

    return () => {
      clearInterval(intervalId);
    };
  }, []);

  return (
    <div className="flex flex-col items-start">
      <div className="mb-1 flex items-center gap-2 px-1">
        <span className="cmd-text-secondary text-xs font-medium">Jarvis</span>
        <span className="cmd-text-muted text-[11px]">
          Thinking {elapsedSec.toFixed(1)}s
        </span>
      </div>
      <div
        role="status"
        aria-label={`Jarvis is thinking, ${elapsedSec.toFixed(1)} seconds elapsed`}
        className="inline-flex items-center gap-1.5 rounded-2xl rounded-bl-sm border px-4 py-3"
        style={{
          backgroundColor: "var(--bubble-assistant-bg)",
          borderColor: "var(--bubble-assistant-border)",
        }}
      >
        <span className="typing-dot" />
        <span className="typing-dot typing-dot--2" />
        <span className="typing-dot typing-dot--3" />
      </div>
    </div>
  );
}
