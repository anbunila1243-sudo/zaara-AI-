import { memo } from "react";
import { ClockCard } from "./ClockCard";

function SunIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

export const TopBar = memo(function TopBar({
  connected,
  browserOnline = true,
  status = "idle",
  theme,
  onToggleTheme,
}) {
  const isDark = theme === "dark";
  const isOffline = !browserOnline || status === "offline";
  const pillLabel = isOffline
    ? "Offline"
    : connected
      ? "Connected"
      : "Reconnecting";

  const pillBg =
    isOffline || !connected
      ? "var(--status-disconnected-bg)"
      : "var(--status-connected-bg)";
  const pillBorder =
    isOffline || !connected
      ? "var(--status-disconnected-border)"
      : "var(--status-connected-border)";
  const pillText =
    isOffline || !connected
      ? "var(--status-disconnected-text)"
      : "var(--status-connected-text)";
  const dotColor = isOffline
    ? "bg-zinc-400"
    : connected
      ? "bg-emerald-400"
      : "bg-red-500";

  return (
    <header className="cmd-header flex shrink-0 items-center justify-between gap-3 border-b px-4 py-2.5 sm:px-6">
      <div className="flex items-center gap-3">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle
            cx="12"
            cy="12"
            r="9"
            stroke="var(--accent-bright)"
            strokeWidth="1.6"
            opacity="0.72"
          />
          <circle cx="12" cy="12" r="3.8" fill="var(--accent-bright)" />
        </svg>
        <div>
          <h1 className="cmd-text-primary text-sm font-bold uppercase tracking-[0.22em]">
            ZAARA
          </h1>
          <p className="cmd-text-muted text-[10px] font-medium uppercase tracking-[0.16em]">
            COMMAND CENTER
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <ClockCard compact />

        <div
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium"
          style={{
            backgroundColor: pillBg,
            borderColor: pillBorder,
            color: pillText,
          }}
        >
          <span
            aria-hidden="true"
            className={`status-dot-pulse h-2 w-2 rounded-full ${dotColor}`}
          />
          <span>{pillLabel}</span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
          title={isDark ? "Switch to light theme" : "Switch to dark theme"}
          className="cmd-elevated cmd-text-secondary inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition hover:opacity-90"
        >
          {isDark ? <SunIcon /> : <MoonIcon />}
          <span className="hidden sm:inline">{isDark ? "Light" : "Dark"}</span>
        </button>
      </div>
    </header>
  );
});
