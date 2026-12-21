import { memo, useCallback, useEffect, useRef, useState } from "react";
import { speakText } from "../lib/speechLang";
import { MarkdownMessage } from "./MarkdownMessage";
import { UserMessageBubble } from "./UserMessageBubble";
import { formatFullDateTime, formatShortTime } from "./formatTime";

function SpeakerLoadingIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      className="animate-spin motion-reduce:animate-none"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" strokeOpacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" strokeLinecap="round" />
    </svg>
  );
}

function SpeakerIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M19 5a10 10 0 0 1 0 14" />
    </svg>
  );
}

const BUBBLE_VARS = {
  assistant: {
    align: "items-start",
    label: "Zaara",
    surfaceClass: "assistant-bubble",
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
  const [ttsLoading, setTtsLoading] = useState(false);
  const timerRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = useCallback(async () => {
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
  }, [message.text]);

  const handleRetry = useCallback(() => {
    onRetry?.(message.id);
  }, [onRetry, message.id]);

  const handleSpeak = useCallback(() => {
    speakText(message.text, {
      onLoadingChange: (loading) => {
        if (mountedRef.current) {
          setTtsLoading(loading);
        }
      },
    });
  }, [message.text]);

  if (message.role === "user") {
    return (
      <UserMessageBubble
        message={message}
        canRetry={canRetry}
        onRetry={onRetry}
      />
    );
  }

  const style = BUBBLE_VARS[message.role] || BUBBLE_VARS.assistant;
  const showCopy = message.role === "assistant";
  const showRetry = message.role === "error" || message.status === "error";

  return (
    <div className={`chat-bubble-enter flex flex-col ${style.align}`}>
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
        className={`max-w-[88%] break-words rounded-2xl border px-4 py-2.5 text-sm leading-relaxed ${
          style.surfaceClass || ""
        } ${style.corner}`}
        style={
          style.surfaceClass
            ? undefined
            : {
                backgroundColor: style.bg,
                borderColor: style.border,
                color: style.text,
              }
        }
      >
        {message.role === "assistant" ? (
          <MarkdownMessage text={message.text} />
        ) : (
          <p className="whitespace-pre-wrap font-sans">{message.text}</p>
        )}

        {(showCopy || showRetry) && (
          <div className="mt-2 flex items-center justify-end gap-2 border-t border-current/15 pt-1.5">
            {showCopy && (
              <>
                <button
                  type="button"
                  onClick={handleSpeak}
                  disabled={ttsLoading}
                  aria-busy={ttsLoading}
                  aria-label="Speak reply"
                  title={ttsLoading ? "Generating speech..." : "Replay reply aloud"}
                  className="cmd-text-muted inline-flex items-center justify-center rounded-lg px-1.5 py-1 text-[11px] font-medium transition hover:opacity-80 disabled:cursor-wait disabled:opacity-70"
                >
                  {ttsLoading ? <SpeakerLoadingIcon /> : <SpeakerIcon />}
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  aria-label={copied ? "Copied reply" : "Copy reply"}
                  className="cmd-text-muted rounded-lg px-2 py-0.5 text-[11px] font-medium transition hover:opacity-80"
                >
                  {copied ? "Copied" : "Copy"}
                </button>
              </>
            )}
            {showRetry && (
              <button
                type="button"
                disabled={!canRetry}
                onClick={handleRetry}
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
