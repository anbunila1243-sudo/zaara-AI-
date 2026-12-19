const SUGGESTION_CHIPS = [
  "en peru enna?",
  "Chennai weather sollu",
  "time enna?",
];

export function TranscriptEmptyState({ connected, onSendSuggestion }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="space-y-1">
        <p className="cmd-text-primary text-sm font-medium">
          Ask anything in English or Tamil to begin.
        </p>
        <p className="cmd-text-muted text-xs">
          ஆங்கிலம் அல்லது தமிழில் எதையும் கேளுங்கள்.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        {SUGGESTION_CHIPS.map((chip) => (
          <button
            key={chip}
            type="button"
            disabled={!connected}
            onClick={() => onSendSuggestion?.(chip)}
            className="cmd-elevated cmd-text-secondary rounded-full border px-3 py-1.5 text-xs font-medium transition hover:border-red-500/60 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {chip}
          </button>
        ))}
      </div>
    </div>
  );
}
