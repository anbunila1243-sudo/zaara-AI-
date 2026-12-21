import { memo, useCallback } from "react";

const QUICK_ACTIONS = [
  "en peru enna?",
  "Chennai weather sollu",
  "time enna?",
  "calculate 15*3",
];

const QuickChip = memo(function QuickChip({
  prompt,
  disabled,
  onSelectAction,
}) {
  const handleClick = useCallback(() => {
    onSelectAction?.(prompt);
  }, [onSelectAction, prompt]);

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={handleClick}
      className="quick-chip cmd-elevated cmd-text-secondary rounded-full border px-3 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-45"
    >
      {prompt}
    </button>
  );
});

export const QuickActionsCard = memo(function QuickActionsCard({
  connected,
  thinking,
  onSelectAction,
}) {
  const disabled = !connected || thinking;

  return (
    <section
      aria-label="Quick actions"
      className="glass-card cmd-card shrink-0 border p-4"
    >
      <h2 className="cmd-text-muted mb-3 text-[11px] font-semibold uppercase tracking-[0.16em]">
        Quick Actions
      </h2>
      <div className="flex flex-wrap gap-2">
        {QUICK_ACTIONS.map((prompt) => (
          <QuickChip
            key={prompt}
            prompt={prompt}
            disabled={disabled}
            onSelectAction={onSelectAction}
          />
        ))}
      </div>
    </section>
  );
});
