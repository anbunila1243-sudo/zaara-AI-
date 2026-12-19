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

export function HeaderBar({ connected, theme, onToggleTheme }) {
  const isDark = theme === "dark";

  return (
    <header className="cmd-header flex shrink-0 items-center justify-between gap-4 border-b px-4 py-3 sm:px-6">
      <div className="flex items-center gap-3">
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          style={{ color: "var(--accent-bright)" }}
        >
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.5" opacity="0.6" />
          <circle cx="12" cy="12" r="4" fill="currentColor" />
        </svg>
        <div>
          <h1 className="cmd-text-primary text-sm font-bold uppercase tracking-[0.22em]">
            JARVIS
          </h1>
          <p className="cmd-text-muted text-[10px] font-medium uppercase tracking-[0.16em]">
            Command Center
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium"
          style={{
            backgroundColor: connected
              ? "var(--status-connected-bg)"
              : "var(--status-disconnected-bg)",
            borderColor: connected
              ? "var(--status-connected-border)"
              : "var(--status-disconnected-border)",
            color: connected
              ? "var(--status-connected-text)"
              : "var(--status-disconnected-text)",
          }}
        >
          <span
            aria-hidden="true"
            className={`h-2 w-2 rounded-full ${
              connected ? "bg-emerald-400" : "bg-red-500"
            }`}
          />
          <span>{connected ? "Connected" : "Disconnected"}</span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
          title={isDark ? "Switch to light theme" : "Switch to dark theme"}
          className="cmd-elevated cmd-text-secondary inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition hover:opacity-90"
        >
          {isDark ? <SunIcon /> : <MoonIcon />}
          <span>{isDark ? "Light" : "Dark"}</span>
        </button>
      </div>
    </header>
  );
}
