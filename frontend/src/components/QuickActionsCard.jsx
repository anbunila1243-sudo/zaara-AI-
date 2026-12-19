const QUICK_ACTIONS = [
  "en peru enna?",
  "Chennai weather sollu",
  "time enna?",
  "calculate 15*3",
];

export function QuickActionsCard({ connected, thinking, onSelectAction }) {
  const disabled = !connected || thinking;

  return (
    <section
      aria-label="Quick actions"
      className="cmd-card shrink-0 border p-4"
    >
      <h2 className="cmd-text-muted mb-3 text-[11px] font-semibold uppercase tracking-[0.16em]">
        Quick Actions
      </h2>
      <div className="flex flex-wrap gap-2">
        {QUICK_ACTIONS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={disabled}
            onClick={() => onSelectAction?.(prompt)}
            className="cmd-elevated cmd-text-secondary rounded-full border px-3 py-1.5 text-xs font-medium transition hover:border-red-500/60 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {prompt}
          </button>
        ))}
      </div>
    </section>
  );
}
