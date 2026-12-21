import { memo } from "react";

export const ToastStack = memo(function ToastStack({ toasts, onDismiss }) {
  if (!toasts || toasts.length === 0) {
    return null;
  }

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 top-16 z-40 flex max-w-xs flex-col gap-2"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="glass-card cmd-card pointer-events-auto flex items-center justify-between gap-3 border px-3.5 py-2 text-xs shadow-lg"
          style={{
            borderColor:
              toast.tone === "error"
                ? "var(--status-disconnected-border)"
                : "var(--border-card-hover)",
            color:
              toast.tone === "error"
                ? "var(--status-disconnected-text)"
                : "var(--text-primary)",
          }}
        >
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => onDismiss?.(toast.id)}
            aria-label="Dismiss notification"
            className="cmd-text-muted text-xs hover:opacity-80"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
});
