import { memo } from "react";

const SHORTCUTS = [
  { keys: "Enter", action: "Send message" },
  { keys: "Shift + Enter", action: "Insert newline" },
  { keys: "Ctrl + K", action: "Focus input" },
  { keys: "Esc", action: "Clear input and blur" },
  { keys: "Ctrl + L", action: "Clear conversation" },
];

export const SettingsPanel = memo(function SettingsPanel({
  theme,
  onToggleTheme,
  onResetView,
}) {
  const isDark = theme === "dark";

  return (
    <section
      aria-label="Dashboard settings"
      className="glass-card cmd-card flex h-full min-h-[18rem] flex-col border"
    >
      <header
        className="border-b px-4 py-3"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <h2 className="cmd-text-primary text-xs font-semibold uppercase tracking-[0.16em]">
          Settings
        </h2>
        <p className="cmd-text-muted mt-0.5 text-[11px]">
          Theme preferences, shortcuts, and panel controls.
        </p>
      </header>

      <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
        <div className="cmd-elevated flex items-center justify-between gap-3 rounded-xl border p-3">
          <div>
            <p className="cmd-text-primary text-xs font-semibold uppercase tracking-[0.12em]">
              Theme
            </p>
            <p className="cmd-text-muted text-xs">
              Current mode: {isDark ? "Dark Command" : "Light"}
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="rounded-full border px-3.5 py-1.5 text-xs font-semibold transition"
            style={{
              backgroundColor: "var(--btn-primary-bg)",
              borderColor: "var(--accent)",
              color: "var(--btn-primary-text)",
            }}
          >
            {isDark ? "Switch to Light" : "Switch to Dark"}
          </button>
        </div>

        <div className="cmd-elevated rounded-xl border p-3">
          <p className="cmd-text-primary mb-2 text-xs font-semibold uppercase tracking-[0.12em]">
            Keyboard Shortcuts
          </p>
          <ul className="space-y-1.5 text-xs">
            {SHORTCUTS.map(({ keys, action }) => (
              <li
                key={keys}
                className="flex items-center justify-between gap-2"
              >
                <span className="cmd-text-secondary">{action}</span>
                <kbd className="cmd-card cmd-text-primary rounded border px-2 py-0.5 font-mono text-[11px]">
                  {keys}
                </kbd>
              </li>
            ))}
          </ul>
        </div>

        <div className="cmd-elevated flex items-center justify-between gap-3 rounded-xl border p-3">
          <div>
            <p className="cmd-text-primary text-xs font-semibold uppercase tracking-[0.12em]">
              Panel Layout
            </p>
            <p className="cmd-text-muted text-xs">
              Return the workspace panel to Chat without clearing data.
            </p>
          </div>
          <button
            type="button"
            onClick={onResetView}
            className="cmd-card cmd-text-secondary rounded-full border px-3.5 py-1.5 text-xs font-medium transition hover:border-red-500/60"
          >
            Reset view
          </button>
        </div>
      </div>
    </section>
  );
});
