import { memo, useCallback } from "react";
import { formatFullDateTime, formatShortTime } from "./formatTime";

export const UserMessageBubble = memo(function UserMessageBubble({
  message,
  canRetry,
  onRetry,
}) {
  const showRetry = message.role === "error" || message.status === "error";

  const handleRetry = useCallback(() => {
    onRetry?.(message.id);
  }, [onRetry, message.id]);

  return (
    <div className="chat-bubble-enter flex flex-col items-end">
      <div className="user-bubble break-words rounded-2xl rounded-br-[4px]">
        <p className="whitespace-pre-wrap font-sans">{message.text}</p>

        {showRetry && (
          <div className="mt-2 flex items-center justify-end gap-2 border-t border-current/15 pt-1.5">
            <button
              type="button"
              disabled={!canRetry}
              onClick={handleRetry}
              aria-label="Retry last message"
              className="rounded-lg border border-current/30 px-2.5 py-0.5 text-[11px] font-semibold transition hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Retry
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-2 px-1">
        <span className="sr-only">You</span>
        <span
          title={formatFullDateTime(message.createdAt)}
          className="user-bubble-ts"
        >
          {formatShortTime(message.createdAt)}
        </span>
        <span aria-hidden="true" title="You" className="user-avatar">
          A
        </span>
      </div>
    </div>
  );
});
