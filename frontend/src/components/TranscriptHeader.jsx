export function TranscriptHeader({
  count,
  searchQuery,
  onSearchChange,
  confirmingClear,
  onRequestClear,
  onConfirmClear,
  onCancelClear,
  onExport,
}) {
  return (
    <header
      className="space-y-2.5 border-b px-4 py-3"
      style={{ borderColor: "var(--border-subtle)" }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="cmd-text-primary text-xs font-semibold uppercase tracking-[0.16em]">
            Chat
          </h2>
          <span className="cmd-elevated cmd-text-secondary rounded-md border px-2 py-0.5 text-xs font-medium">
            {count}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onExport}
            disabled={count === 0}
            aria-label="Export transcript as text file"
            className="cmd-elevated cmd-text-secondary rounded-lg border px-2.5 py-1 text-xs font-medium transition hover:border-red-500/50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            Export
          </button>

          {confirmingClear ? (
            <div className="cmd-elevated flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs">
              <span className="cmd-text-secondary font-medium">Clear?</span>
              <button
                type="button"
                onClick={onConfirmClear}
                aria-label="Confirm clear conversation"
                className="rounded px-1.5 py-0.5 font-semibold text-red-400 hover:bg-red-500/15"
              >
                Yes
              </button>
              <button
                type="button"
                onClick={onCancelClear}
                aria-label="Cancel clear conversation"
                className="cmd-text-muted rounded px-1.5 py-0.5 font-medium hover:opacity-80"
              >
                No
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onRequestClear}
              disabled={count === 0}
              aria-label="Clear conversation"
              className="cmd-elevated cmd-text-secondary rounded-lg border px-2.5 py-1 text-xs font-medium transition hover:border-red-500/50 disabled:cursor-not-allowed disabled:opacity-45"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <input
        type="search"
        value={searchQuery}
        onChange={(event) => onSearchChange(event.target.value)}
        placeholder="Search chat..."
        aria-label="Search chat messages"
        className="cmd-elevated cmd-text-primary w-full rounded-lg border px-3 py-1.5 text-xs placeholder:text-zinc-500"
      />
    </header>
  );
}
