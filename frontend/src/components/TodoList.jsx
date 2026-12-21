import { memo, useCallback, useState } from "react";

const TodoRow = memo(function TodoRow({ item, onToggle, onEdit, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.text);

  const handleToggle = useCallback(() => {
    onToggle?.(item);
  }, [onToggle, item]);

  const handleDelete = useCallback(() => {
    onDelete?.(item.id);
  }, [onDelete, item.id]);

  const handleSave = useCallback(
    (event) => {
      event.preventDefault();
      const cleaned = draft.trim();
      if (!cleaned) {
        return;
      }
      onEdit?.(item.id, cleaned);
      setEditing(false);
    },
    [draft, onEdit, item.id],
  );

  return (
    <li className="cmd-elevated flex items-center justify-between gap-2 rounded-xl border px-3 py-2">
      {editing ? (
        <form onSubmit={handleSave} className="flex flex-1 items-center gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            aria-label={`Edit ${item.text}`}
            className="cmd-card cmd-text-primary flex-1 rounded-lg border px-2 py-1 text-xs"
          />
          <button
            type="submit"
            className="rounded-lg px-2.5 py-1 text-[11px] font-semibold"
            style={{
              backgroundColor: "var(--btn-primary-bg)",
              color: "var(--btn-primary-text)",
            }}
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="cmd-text-muted text-[11px]"
          >
            Cancel
          </button>
        </form>
      ) : (
        <>
          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
            <input
              type="checkbox"
              checked={Boolean(item.done)}
              onChange={handleToggle}
              aria-label={`Toggle ${item.text}`}
              className="h-4 w-4 accent-red-500"
            />
            <span
              className={`cmd-text-primary truncate text-xs ${
                item.done ? "line-through opacity-55" : ""
              }`}
            >
              {item.text}
            </span>
          </label>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setDraft(item.text);
                setEditing(true);
              }}
              aria-label={`Edit ${item.text}`}
              className="cmd-text-muted rounded px-1.5 py-0.5 text-[11px] hover:opacity-80"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={handleDelete}
              aria-label={`Delete ${item.text}`}
              className="text-[11px] font-medium text-red-400 hover:opacity-80"
            >
              Delete
            </button>
          </div>
        </>
      )}
    </li>
  );
});

export const TodoList = memo(function TodoList({
  todos = [],
  loading = false,
  onAdd,
  onToggle,
  onEdit,
  onDelete,
}) {
  const [draft, setDraft] = useState("");

  const submitDraft = useCallback(() => {
    const cleaned = draft.trim();
    if (!cleaned) {
      return;
    }
    const result = onAdd?.(cleaned);
    if (result && typeof result.then === "function") {
      result.then(
        (ok) => {
          if (ok !== false) {
            setDraft("");
          }
        },
        () => {},
      );
      return;
    }
    if (result !== false) {
      setDraft("");
    }
  }, [draft, onAdd]);

  const handleSubmit = useCallback(
    (event) => {
      event.preventDefault();
      submitDraft();
    },
    [submitDraft],
  );

  const handleKeyDown = useCallback(
    (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        submitDraft();
      }
    },
    [submitDraft],
  );

  return (
    <section
      aria-label="To-do list"
      className="glass-card cmd-card flex flex-col border p-4"
    >
      <h2 className="cmd-text-primary text-xs font-semibold uppercase tracking-[0.16em]">
        To-Do List
      </h2>

      <form onSubmit={handleSubmit} className="mt-3 flex items-center gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Add a task..."
          aria-label="New todo"
          className="cmd-elevated cmd-text-primary flex-1 rounded-lg border px-3 py-1.5 text-xs"
        />
        <button
          type="submit"
          aria-label="Add todo"
          className="rounded-lg px-3.5 py-1.5 text-xs font-semibold"
          style={{
            backgroundColor: "var(--btn-primary-bg)",
            color: "var(--btn-primary-text)",
          }}
        >
          Add
        </button>
      </form>

      <ul className="mt-3 space-y-2">
        {loading && todos.length === 0 ? (
          <li className="cmd-text-muted text-xs">Loading tasks...</li>
        ) : todos.length === 0 ? (
          <li className="cmd-text-muted text-xs">No tasks yet.</li>
        ) : (
          todos.map((item) => (
            <TodoRow
              key={item.id}
              item={item}
              onToggle={onToggle}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))
        )}
      </ul>
    </section>
  );
});
