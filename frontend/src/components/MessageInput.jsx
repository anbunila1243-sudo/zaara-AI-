import { useEffect, useRef, useState } from "react";

const MAX_TEXTAREA_HEIGHT_PX = 136;

function MicIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" />
    </svg>
  );
}

export function MessageInput({
  connected,
  thinking,
  onSend,
  onRequestClear,
}) {
  const [text, setText] = useState("");
  const textareaRef = useRef(null);

  const isDisabled = !connected || thinking;
  const canSend = !isDisabled && text.trim().length > 0;

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) {
      return;
    }
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_TEXTAREA_HEIGHT_PX)}px`;
  }, [text]);

  useEffect(() => {
    const handleGlobalKeyDown = (event) => {
      if (event.ctrlKey && !event.metaKey && !event.altKey) {
        const key = event.key.toLowerCase();
        if (key === "k") {
          event.preventDefault();
          textareaRef.current?.focus();
        } else if (key === "l") {
          event.preventDefault();
          onRequestClear?.();
        }
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => {
      window.removeEventListener("keydown", handleGlobalKeyDown);
    };
  }, [onRequestClear]);

  const submitMessage = () => {
    if (!canSend) {
      return;
    }
    const sent = onSend(text);
    if (sent) {
      setText("");
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    submitMessage();
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submitMessage();
    } else if (event.key === "Escape") {
      event.preventDefault();
      setText("");
      textareaRef.current?.blur();
    }
  };

  const disabledReason = !connected
    ? "Disconnected — waiting to reconnect before sending."
    : thinking
      ? "Jarvis is thinking — wait for the reply to finish."
      : "";

  return (
    <div className="space-y-1.5">
      <form
        onSubmit={handleSubmit}
        className="flex items-end gap-2 rounded-full border px-4 py-2 transition focus-within:ring-2"
        style={{
          backgroundColor: "var(--bg-input)",
          borderColor: "var(--border-card)",
          "--tw-ring-color": "var(--accent-ring)",
        }}
      >
        <textarea
          ref={textareaRef}
          rows={1}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask Jarvis anything..."
          aria-label="Message Jarvis"
          className="cmd-text-primary max-h-[136px] flex-1 resize-none bg-transparent px-2 py-1.5 font-sans text-sm leading-5 placeholder:text-zinc-500"
        />

        <button
          type="button"
          title="Voice input (coming soon)"
          aria-label="Voice input (coming soon)"
          className="cmd-elevated cmd-text-muted flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition hover:border-red-500/50"
        >
          <MicIcon />
        </button>

        <button
          type="submit"
          disabled={!canSend}
          aria-label="Send message"
          className="h-9 shrink-0 rounded-full px-5 text-xs font-semibold uppercase tracking-[0.12em] transition disabled:cursor-not-allowed"
          style={{
            backgroundColor: canSend
              ? "var(--btn-primary-bg)"
              : "var(--btn-disabled-bg)",
            color: canSend
              ? "var(--btn-primary-text)"
              : "var(--btn-disabled-text)",
          }}
        >
          Send
        </button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 px-3 text-[11px]">
        <span className="cmd-text-muted" role="status" aria-live="polite">
          {disabledReason || "Ready to send."}
        </span>
        <span className="cmd-text-muted opacity-85">
          Enter send · Shift+Enter newline · Ctrl+K focus · Esc clear · Ctrl+L clear chat
        </span>
      </div>
    </div>
  );
}
