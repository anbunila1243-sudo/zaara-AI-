import { memo, useCallback, useState } from "react";

const EventRow = memo(function EventRow({ event, onDelete }) {
  const handleDelete = useCallback(() => {
    onDelete?.(event.id);
  }, [onDelete, event.id]);

  return (
    <li className="cmd-elevated flex items-start justify-between gap-2 rounded-xl border px-3 py-2">
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="cmd-text-primary truncate text-xs font-semibold">
          {event.title}
        </p>
        <p className="cmd-text-muted text-[11px]">
          {event.date}
          {event.time ? ` · ${event.time}` : ""}
        </p>
        {event.notes && (
          <p className="cmd-text-secondary break-words text-[11px]">
            {event.notes}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={handleDelete}
        aria-label={`Delete ${event.title}`}
        className="shrink-0 text-[11px] font-medium text-red-400 hover:opacity-80"
      >
        Delete
      </button>
    </li>
  );
});

export const EventList = memo(function EventList({
  events = [],
  onAdd,
  onDelete,
}) {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [notes, setNotes] = useState("");

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      if (!title.trim() || !date) {
        return;
      }
      await onAdd?.({
        title: title.trim(),
        date,
        time: time || null,
        notes: notes.trim(),
      });
      setTitle("");
      setDate("");
      setTime("");
      setNotes("");
    },
    [title, date, time, notes, onAdd],
  );

  return (
    <section
      aria-label="Local calendar"
      className="glass-card cmd-card flex flex-col border p-4"
    >
      <h2 className="cmd-text-primary text-xs font-semibold uppercase tracking-[0.16em]">
        Calendar
      </h2>
      <p className="cmd-text-muted mt-0.5 text-[11px]">
        Local calendar. Google sync is not connected yet.
      </p>

      <form onSubmit={handleSubmit} className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Event title"
          aria-label="Event title"
          required
          className="cmd-elevated cmd-text-primary rounded-lg border px-3 py-1.5 text-xs sm:col-span-2"
        />
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          aria-label="Event date"
          required
          className="cmd-elevated cmd-text-primary rounded-lg border px-3 py-1.5 text-xs"
        />
        <input
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
          aria-label="Event time (optional)"
          className="cmd-elevated cmd-text-primary rounded-lg border px-3 py-1.5 text-xs"
        />
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Notes (optional)"
          aria-label="Event notes"
          className="cmd-elevated cmd-text-primary rounded-lg border px-3 py-1.5 text-xs sm:col-span-2"
        />
        <button
          type="submit"
          className="rounded-lg px-3 py-1.5 text-xs font-semibold sm:col-span-2"
          style={{
            backgroundColor: "var(--btn-primary-bg)",
            color: "var(--btn-primary-text)",
          }}
        >
          Add Event
        </button>
      </form>

      <ul className="mt-3 space-y-2">
        {events.length === 0 ? (
          <li className="cmd-text-muted text-xs">No upcoming events.</li>
        ) : (
          events.map((event) => (
            <EventRow key={event.id} event={event} onDelete={onDelete} />
          ))
        )}
      </ul>
    </section>
  );
});
