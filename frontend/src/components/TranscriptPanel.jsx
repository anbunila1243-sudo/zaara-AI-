import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { MessageRow } from "./MessageRow";
import { TranscriptEmptyState } from "./TranscriptEmptyState";
import { TranscriptHeader } from "./TranscriptHeader";
import { TypingIndicator } from "./TypingIndicator";
import { formatFullDateTime } from "./formatTime";

const PAUSE_SCROLL_THRESHOLD_PX = 120;

export function TranscriptPanel({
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
  const scrollRef = useRef(null);
  const pausedRef = useRef(false);
  const prevCountRef = useRef(messages.length);
  const [paused, setPaused] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const deferredQuery = useDeferredValue(searchQuery);

  const visibleMessages = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    if (!q) {
      return messages;
    }
    return messages.filter((msg) => msg.text.toLowerCase().includes(q));
  }, [messages, deferredQuery]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) {
      return;
    }
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nextPaused = distanceFromBottom > PAUSE_SCROLL_THRESHOLD_PX;
    pausedRef.current = nextPaused;
    setPaused(nextPaused);
    if (!nextPaused) {
      setUnreadCount(0);
    }
  };

  useEffect(() => {
    if (messages.length === 0) {
      prevCountRef.current = 0;
      pausedRef.current = false;
      setPaused(false);
      setUnreadCount(0);
      return;
    }

    const delta = messages.length - prevCountRef.current;
    prevCountRef.current = messages.length;

    if (pausedRef.current) {
      if (delta > 0) {
        setUnreadCount((prev) => prev + delta);
      }
      return;
    }

    const el = scrollRef.current;
    el?.scrollTo?.({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, thinking]);

  const jumpToLatest = () => {
    const el = scrollRef.current;
    pausedRef.current = false;
    setPaused(false);
    setUnreadCount(0);
    el?.scrollTo?.({ top: el.scrollHeight, behavior: "smooth" });
  };

  const handleExport = () => {
    const lines = messages.map((msg) => {
      const stamp = formatFullDateTime(msg.createdAt);
      return `[${stamp}] ${msg.role.toUpperCase()}: ${msg.text}`;
    });
    const blob = new Blob([lines.join("\n\n")], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `jarvis-transcript-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const showEmpty = messages.length === 0 && !thinking;

  return (
    <section
      aria-label="Live transcript"
      className={`cmd-card relative flex h-full min-h-[18rem] flex-col border ${
        highlighted ? "ring-1 ring-red-500/60" : ""
      }`}
    >
      <TranscriptHeader
        count={messages.length}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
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
}
