import { memo, useCallback, useEffect, useRef, useState } from "react";
import { useKeyboardShortcuts } from "../hooks/useKeyboardShortcuts";
import { useSpeechInput } from "../hooks/useSpeechInput";
import { VoiceButton } from "./VoiceButton";

const MAX_TEXTAREA_HEIGHT_PX = 136;

export const MessageInput = memo(function MessageInput({
  connected,
  thinking,
  onSend,
  onRequestClear,
  speechSupported,
  speechListening,
  onToggleSpeech,
  dictatedDraft,
}) {
  const [text, setText] = useState("");
  const textareaRef = useRef(null);

  const appendDraft = useCallback((transcript) => {
    setText((prev) => (prev ? `${prev} ${transcript}` : transcript));
    textareaRef.current?.focus();
  }, []);

  const localSpeech = useSpeechInput({ onTranscript: appendDraft });
  const isMicSupported =
    speechSupported !== undefined ? speechSupported : localSpeech.supported;
  const isMicListening =
    speechListening !== undefined ? speechListening : localSpeech.listening;
  const handleToggleMic = onToggleSpeech || localSpeech.toggleListening;

  useEffect(() => {
    if (dictatedDraft?.text) {
      appendDraft(dictatedDraft.text);
    }
  }, [dictatedDraft, appendDraft]);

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

  const clearInput = useCallback(() => setText(""), []);

  useKeyboardShortcuts({
    inputRef: textareaRef,
    onClearInput: clearInput,
    onRequestClear,
  });

  const submitMessage = useCallback(() => {
    if (!canSend) {
      return;
    }
    if (onSend(text)) {
      setText("");
    }
  }, [canSend, onSend, text]);

  const handleSubmit = useCallback(
    (event) => {
      event.preventDefault();
      submitMessage();
    },
    [submitMessage],
  );

  const handleKeyDown = useCallback(
    (event) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        submitMessage();
      }
    },
    [submitMessage],
  );

  const disabledReason = !connected
    ? "Disconnected — waiting to reconnect before sending."
    : thinking
      ? "Zaara is thinking — wait for the reply to finish."
      : "";

  return (
    <div className="space-y-1">
      <form
        onSubmit={handleSubmit}
        className="glass-input flex items-end gap-2 rounded-full border px-4 py-1.5 transition focus-within:ring-2"
        style={{ "--tw-ring-color": "var(--accent-ring)" }}
      >
        <textarea
          ref={textareaRef}
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask Zaara anything..."
          aria-label="Message Zaara"
          className="cmd-text-primary max-h-[136px] flex-1 resize-none bg-transparent px-2 py-1.5 font-sans text-sm leading-5 placeholder:text-zinc-500"
        />

        <VoiceButton
          supported={isMicSupported}
          listening={isMicListening}
          onToggle={handleToggleMic}
        />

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
        <span className="cmd-text-muted hidden opacity-85 sm:inline">
          Enter send · Shift+Enter newline · Ctrl+K focus · Esc clear · Ctrl+L clear chat
        </span>
      </div>
    </div>
  );
});
