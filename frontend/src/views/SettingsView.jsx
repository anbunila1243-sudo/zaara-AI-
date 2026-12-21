import { memo, useEffect, useState } from "react";

const SHORTCUTS = [
  { keys: "Enter", action: "Send message" },
  { keys: "Shift + Enter", action: "Insert newline" },
  { keys: "Ctrl + K", action: "Focus input" },
  { keys: "Esc", action: "Clear input and blur" },
  { keys: "Ctrl + L", action: "Clear conversation" },
];

export const SettingsView = memo(function SettingsView({
  settings,
  theme,
  onToggleTheme,
  onSaveSetting,
  onResetView,
  onToast,
}) {
  const [nameDraft, setNameDraft] = useState(settings.user_name || "Anbu");
  const [savingName, setSavingName] = useState(false);
  const [savingTts, setSavingTts] = useState(false);

  useEffect(() => {
    setNameDraft(settings.user_name || "Anbu");
  }, [settings.user_name]);

  const ttsEnabled = String(settings.tts_enabled).toLowerCase() === "true";

  const handleSaveName = async (e) => {
    e.preventDefault();
    setSavingName(true);
    try {
      await onSaveSetting("user_name", nameDraft.trim() || "Anbu");
      onToast?.("Name updated");
    } catch (err) {
      onToast?.(err?.message || "Failed to save name", "error");
    } finally {
      setSavingName(false);
    }
  };

  const handleToggleTts = async () => {
    const nextValue = ttsEnabled ? "false" : "true";
    setSavingTts(true);
    try {
      await onSaveSetting("tts_enabled", nextValue);
      onToast?.(ttsEnabled ? "Voice replies disabled" : "Voice replies enabled");
    } catch (err) {
      onToast?.(err?.message || "Failed to update TTS setting", "error");
    } finally {
      setSavingTts(false);
    }
  };

  return (
    <div className="panel-switch-enter grid h-full grid-cols-1 gap-4 overflow-y-auto lg:grid-cols-2">
      <section className="glass-card cmd-card border p-4">
        <h2 className="cmd-text-primary text-xs font-semibold uppercase tracking-[0.16em]">
          Profile
        </h2>
        <form onSubmit={handleSaveName} className="mt-3 flex gap-2">
          <input
            type="text"
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            aria-label="Your name"
            className="cmd-elevated cmd-text-primary flex-1 rounded-lg border px-3 py-1.5 text-xs"
          />
          <button
            type="submit"
            disabled={savingName}
            className="rounded-full px-4 py-1.5 text-xs font-semibold"
            style={{
              backgroundColor: "var(--btn-primary-bg)",
              color: "var(--btn-primary-text)",
            }}
          >
            {savingName ? "Saving..." : "Save"}
          </button>
        </form>
      </section>

      <section className="glass-card cmd-card space-y-3 border p-4">
        <h2 className="cmd-text-primary text-xs font-semibold uppercase tracking-[0.16em]">
          Preferences
        </h2>

        <div className="cmd-elevated flex items-center justify-between rounded-xl border px-3 py-2">
          <span className="cmd-text-secondary text-xs">
            Theme ({theme === "dark" ? "Dark" : "Light"})
          </span>
          <button
            type="button"
            onClick={onToggleTheme}
            className="rounded-full px-3 py-1 text-xs font-semibold"
            style={{
              backgroundColor: "var(--btn-primary-bg)",
              color: "var(--btn-primary-text)",
            }}
          >
            Switch to {theme === "dark" ? "Light" : "Dark"}
          </button>
        </div>

        <div className="cmd-elevated flex items-center justify-between rounded-xl border px-3 py-2">
          <span className="cmd-text-secondary text-xs">
            Speak replies (Browser TTS)
          </span>
          <button
            type="button"
            role="switch"
            aria-label="Speak replies"
            aria-checked={ttsEnabled}
            disabled={savingTts}
            onClick={handleToggleTts}
            className="cmd-card cmd-text-primary rounded-full border px-3 py-1 text-xs font-semibold disabled:opacity-50"
          >
            {ttsEnabled ? "On" : "Off"}
          </button>
        </div>

        <div className="cmd-elevated flex items-center justify-between rounded-xl border px-3 py-2">
          <span className="cmd-text-secondary text-xs">
            Reset panel view (no data cleared)
          </span>
          <button
            type="button"
            onClick={onResetView}
            className="cmd-card cmd-text-secondary rounded-full border px-3 py-1 text-xs font-medium hover:border-red-500/60"
          >
            Reset view
          </button>
        </div>
      </section>

      <section className="glass-card cmd-card border p-4 lg:col-span-2">
        <h2 className="cmd-text-primary mb-2 text-xs font-semibold uppercase tracking-[0.16em]">
          Keyboard Shortcuts
        </h2>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {SHORTCUTS.map(({ keys, action }) => (
            <li
              key={keys}
              className="cmd-elevated flex items-center justify-between rounded-xl border px-3 py-2 text-xs"
            >
              <span className="cmd-text-secondary">{action}</span>
              <kbd className="cmd-card cmd-text-primary rounded border px-2 py-0.5 font-mono text-[11px]">
                {keys}
              </kbd>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
});
