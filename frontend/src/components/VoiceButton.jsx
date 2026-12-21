import { memo } from "react";

function MicIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" />
    </svg>
  );
}

/**
 * Reusable browser Web Speech API microphone trigger button or tile.
 */
export const VoiceButton = memo(function VoiceButton({
  supported,
  listening,
  onToggle,
  variant = "icon",
  label = "Speech to Text",
}) {
  const tooltip = !supported
    ? "Voice input not supported in this browser"
    : listening
      ? "Stop listening"
      : "Start voice input (en-IN)";

  if (variant === "tile") {
    return (
      <button
        type="button"
        disabled={!supported}
        onClick={onToggle}
        title={tooltip}
        aria-label={supported ? label : tooltip}
        className={`quick-chip cmd-elevated flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-45 ${
          listening ? "border-red-500 text-red-400" : "cmd-text-secondary"
        }`}
      >
        <MicIcon />
        <span>{listening ? "Listening..." : label}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      disabled={!supported}
      onClick={onToggle}
      title={tooltip}
      aria-label={tooltip}
      className={`cmd-elevated flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition disabled:cursor-not-allowed disabled:opacity-45 ${
        listening
          ? "border-red-500 text-red-400 ring-2 ring-red-500/40"
          : "cmd-text-muted hover:border-red-500/50"
      }`}
    >
      <MicIcon />
    </button>
  );
});
