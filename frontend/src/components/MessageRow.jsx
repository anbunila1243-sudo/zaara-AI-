import { memo, useEffect, useRef, useState } from "react";
import { MarkdownMessage } from "./MarkdownMessage";
import { formatFullDateTime, formatShortTime } from "./formatTime";

const BUBBLE_VARS = {
  user: {
    align: "items-end",
    label: "You",
    bg: "var(--bubble-user-bg)",
    border: "var(--bubble-user-border)",
    text: "var(--bubble-user-text)",
    corner: "rounded-br-sm",
  },
  assistant: {
    align: "items-start",
    label: "Jarvis",
    bg: "var(--bubble-assistant-bg)",
    border: "var(--bubble-assistant-border)",
    text: "var(--bubble-assistant-text)",
    corner: "rounded-bl-sm",
  },
  error: {
    align: "items-start",
    label: "Error",
    bg: "var(--bubble-error-bg)",
    border: "var(--bubble-error-border)",
    text: "var(--bubble-error-text)",
    corner: "rounded-bl-sm",
  },
};

export const MessageRow = memo(function MessageRow({
  message,
  canRetry,
  onRetry,
}) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(message.text);
      setCopied(true);
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        setCopied(false);
        timerRef.current = null;
      }, 1500);
    } catch {
      setCopied(false);
    }
  };

  const style = BUBBLE_VARS[message.role] || BUBBLE_VARS.assistant;
  const showCopy = message.role === "assistant";
  const showRetry = message.role === "error" || message.status === "error";

  return (
    <div className={`flex flex-col ${style.align}`}>
      <div className="mb-1 flex items-center gap-2 px-1">
        <span className="cmd-text-secondary text-xs font-medium">
          {style.label}
        </span>
        <span
          title={formatFullDateTime(message.createdAt)}
          className="cmd-text-muted text-[11px]"
        >
          {formatShortTime(message.createdAt)}
        </span>
      </div>

      <div
        className={`max-w-[88%] break-words rounded-2xl border px-4 py-2.5 text-sm leading-relaxed ${style.corner}`}
        style={{
          backgroundColor: style.bg,
          borderColor: style.border,
          color: style.text,
        }}
      >
        {message.role === "assistant" ? (
          <MarkdownMessage text={message.text} />
        ) : (
          <p className="whitespace-pre-wrap font-sans">{message.text}</p>
        )}

        {(showCopy || showRetry) && (
          <div className="mt-2 flex items-center justify-end gap-2 border-t border-current/15 pt-1.5">
            {showCopy && (
              <button
                type="button"
                onClick={handleCopy}
                aria-label={copied ? "Copied reply" : "Copy reply"}
                className="cmd-text-muted rounded-lg px-2 py-0.5 text-[11px] font-medium transition hover:opacity-80"
              >
                {copied ? "Copied" : "Copy"}
              </button>
            )}
            {showRetry && (
              <button
                type="button"
                disabled={!canRetry}
                onClick={() => onRetry?.(message.id)}
                aria-label="Retry last message"
                className="rounded-lg border border-current/30 px-2.5 py-0.5 text-[11px] font-semibold transition hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Retry
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
});
