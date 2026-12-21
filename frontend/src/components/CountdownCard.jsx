import { memo, useState } from "react";
import { getCountdownStatus } from "../lib/countdown";

export const CountdownCard = memo(function CountdownCard({
  title,
  date,
  onSave,
}) {
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(title);
  const [draftDate, setDraftDate] = useState(date);
  const [saving, setSaving] = useState(false);

  const info = getCountdownStatus(date);

  const handleOpenEdit = () => {
    setDraftTitle(title);
    setDraftDate(date);
    setEditing(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!draftTitle.trim() || !draftDate) {
      return;
    }
    setSaving(true);
    try {
      await onSave?.(draftTitle.trim(), draftDate);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      aria-label="Date countdown"
      className="glass-card cmd-card border p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="cmd-text-primary text-xs font-semibold uppercase tracking-[0.16em]">
          Date Countdown
        </h2>
        <button
          type="button"
          onClick={editing ? () => setEditing(false) : handleOpenEdit}
          className="cmd-elevated cmd-text-secondary rounded-lg border px-2.5 py-1 text-[11px] font-medium hover:border-red-500/50"
        >
          {editing ? "Cancel" : "Edit"}
        </button>
      </div>

      {editing ? (
        <form onSubmit={handleSubmit} className="mt-3 space-y-2">
          <input
            type="text"
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            placeholder="Event title"
            aria-label="Countdown title"
            className="cmd-elevated cmd-text-primary w-full rounded-lg border px-3 py-1.5 text-xs"
          />
          <input
            type="date"
            value={draftDate}
            onChange={(e) => setDraftDate(e.target.value)}
            aria-label="Countdown target date"
            className="cmd-elevated cmd-text-primary w-full rounded-lg border px-3 py-1.5 text-xs"
          />
          <button
            type="submit"
            disabled={saving}
            className="rounded-full px-4 py-1.5 text-xs font-semibold"
            style={{
              backgroundColor: "var(--btn-primary-bg)",
              color: "var(--btn-primary-text)",
            }}
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </form>
      ) : (
        <div className="mt-3 space-y-1">
          <p className="cmd-text-secondary text-xs font-medium">{title}</p>
          <p className="cmd-text-primary text-2xl font-semibold">
            {info.label}
          </p>
          <p className="cmd-text-muted text-[11px]">Target: {date}</p>
        </div>
      )}
    </section>
  );
});
