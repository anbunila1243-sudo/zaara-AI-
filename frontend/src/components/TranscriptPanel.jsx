import { memo, useCallback, useDeferredValue, useMemo, useState } from "react";
import { useAutoScroll } from "../hooks/useAutoScroll";
import { exportTranscriptFile } from "../lib/exportTranscript";
import { MessageRow } from "./MessageRow";
import { TranscriptEmptyState } from "./TranscriptEmptyState";
import { TranscriptHeader } from "./TranscriptHeader";
import { TypingIndicator } from "./TypingIndicator";

export const TranscriptPanel = memo(function TranscriptPanel({
  messages,
  thinking = false,
  connected = false,
  highlighted = false,
  confirmingClear = false,
  onRequestClear,
  onConfirmClear,
  onCancelClear,
  onSendSuggestion,
  onRetry,
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const deferredQuery = useDeferredValue(searchQuery);
  const { scrollRef, paused, unreadCount, handleScroll, jumpToLatest } =
    useAutoScroll(messages.length, thinking);

  const visibleMessages = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    if (!q) {
      return messages;
    }
    return messages.filter((msg) => msg.text.toLowerCase().includes(q));
  }, [messages, deferredQuery]);

  const handleSearchChange = useCallback((value) => {
    setSearchQuery(value);
  }, []);

  const handleExport = useCallback(() => {
    exportTranscriptFile(messages);
  }, [messages]);

  const showEmpty = messages.length === 0 && !thinking;

  return (
    <section
      aria-label="Live transcript"
      className={`glass-card cmd-card relative flex h-full min-h-[18rem] flex-col border ${
        highlighted ? "ring-1 ring-red-500/60" : ""
      }`}
    >
      <TranscriptHeader
        count={messages.length}
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
        confirmingClear={confirmingClear}
        onRequestClear={onRequestClear}
        onConfirmClear={onConfirmClear}
        onCancelClear={onCancelClear}
        onExport={handleExport}
      />

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        tabIndex={0}
        aria-label="Conversation messages"
        className="flex-1 space-y-4 overflow-y-auto p-4 font-sans"
      >
        {showEmpty ? (
          <TranscriptEmptyState
            connected={connected}
            onSendSuggestion={onSendSuggestion}
          />
        ) : visibleMessages.length === 0 ? (
          <div className="cmd-text-muted flex h-full items-center justify-center text-center text-sm">
            No matching messages.
          </div>
        ) : (
          <>
            {visibleMessages.map((msg) => (
              <MessageRow
                key={msg.id}
                message={msg}
                canRetry={connected && !thinking}
                onRetry={onRetry}
              />
            ))}
            {thinking && !deferredQuery.trim() && <TypingIndicator />}
          </>
        )}
      </div>

      {paused && (
        <button
          type="button"
          onClick={jumpToLatest}
          aria-label="Jump to latest messages"
          className="absolute bottom-4 right-4 rounded-full px-3 py-1.5 text-xs font-semibold shadow-lg transition hover:opacity-90"
          style={{
            backgroundColor: "var(--btn-primary-bg)",
            color: "var(--btn-primary-text)",
          }}
        >
          {unreadCount > 0 ? `Jump to latest (${unreadCount})` : "Jump to latest"}
        </button>
      )}
    </section>
  );
});
