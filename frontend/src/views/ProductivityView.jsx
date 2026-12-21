import { memo, useCallback, useEffect, useState } from "react";
import {
  createEvent,
  createTodo,
  deleteEvent,
  deleteTodo,
  fetchEvents,
  fetchTodos,
  updateTodo,
} from "../api/client";
import { EventList } from "../components/EventList";
import { TodoList } from "../components/TodoList";

export const ProductivityView = memo(function ProductivityView({
  focusSection = null,
  connected,
  thinking,
  onSend,
  onToast,
}) {
  const [todos, setTodos] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [minutes, setMinutes] = useState("5");
  const [reminderMsg, setReminderMsg] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([fetchTodos(), fetchEvents()])
      .then(([todoRes, eventRes]) => {
        if (!active) {
          return;
        }
        setTodos(todoRes.items || []);
        setEvents(eventRes.items || []);
      })
      .catch(() => {
        onToast?.("Could not load todos or events from backend.", "error");
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [onToast]);

  const handleAddTodo = useCallback(async (text) => {
    try {
      const created = await createTodo(text);
      setTodos((prev) => [created, ...prev]);
    } catch (err) {
      onToast?.(err?.message || "Failed to add todo", "error");
    }
  }, [onToast]);

  const handleToggleTodo = useCallback(async (item) => {
    try {
      const updated = await updateTodo(item.id, { done: !item.done });
      setTodos((prev) => prev.map((t) => (t.id === item.id ? updated : t)));
    } catch (err) {
      onToast?.(err?.message || "Failed to update todo", "error");
    }
  }, [onToast]);

  const handleEditTodo = useCallback(async (id, text) => {
    try {
      const updated = await updateTodo(id, { text });
      setTodos((prev) => prev.map((t) => (t.id === id ? updated : t)));
    } catch (err) {
      onToast?.(err?.message || "Failed to edit todo", "error");
    }
  }, [onToast]);

  const handleDeleteTodo = useCallback(async (id) => {
    try {
      await deleteTodo(id);
      setTodos((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      onToast?.(err?.message || "Failed to delete todo", "error");
    }
  }, [onToast]);

  const handleAddEvent = useCallback(async (payload) => {
    try {
      await createEvent(payload);
      const refreshed = await fetchEvents();
      setEvents(refreshed.items || []);
    } catch (err) {
      onToast?.(err?.message || "Failed to add event", "error");
    }
  }, [onToast]);

  const handleDeleteEvent = useCallback(async (id) => {
    try {
      await deleteEvent(id);
      setEvents((prev) => prev.filter((ev) => ev.id !== id));
    } catch (err) {
      onToast?.(err?.message || "Failed to delete event", "error");
    }
  }, [onToast]);

  const handleSetTimer = (e) => {
    e.preventDefault();
    const cleanedMsg = reminderMsg.trim();
    const num = Number(minutes);
    if (!cleanedMsg || !Number.isFinite(num) || num <= 0) {
      return;
    }
    if (onSend?.(`${num} minute-la ${cleanedMsg} remind pannu`)) {
      setReminderMsg("");
      onToast?.("Sent reminder to Zaara");
    }
  };

  return (
    <div className="panel-switch-enter grid h-full grid-cols-1 gap-4 overflow-y-auto lg:grid-cols-2">
      <TodoList
        todos={todos}
        loading={loading}
        onAdd={handleAddTodo}
        onToggle={handleToggleTodo}
        onEdit={handleEditTodo}
        onDelete={handleDeleteTodo}
      />

      <div className={focusSection === "calendar" ? "ring-1 ring-red-500/60 rounded-2xl" : ""}>
        <EventList events={events} onAdd={handleAddEvent} onDelete={handleDeleteEvent} />
      </div>

      <section
        aria-label="Notes shortcut"
        className={`glass-card cmd-card flex flex-col justify-between border p-4 ${
          focusSection === "notes" ? "ring-1 ring-red-500/60" : ""
        }`}
      >
        <div>
          <h2 className="cmd-text-primary text-xs font-semibold uppercase tracking-[0.16em]">
            Notes
          </h2>
          <p className="cmd-text-muted mt-1 text-xs">
            Uses Zaara&apos;s SQLite note tools via chat.
          </p>
        </div>
        <button
          type="button"
          disabled={!connected || thinking}
          onClick={() => onSend?.("notes ellam kaattu")}
          className="mt-4 self-start rounded-full px-4 py-1.5 text-xs font-semibold disabled:opacity-45"
          style={{
            backgroundColor: "var(--btn-primary-bg)",
            color: "var(--btn-primary-text)",
          }}
        >
          List my notes
        </button>
      </section>

      <section
        aria-label="Timer reminder"
        className={`glass-card cmd-card border p-4 ${
          focusSection === "timer" ? "ring-1 ring-red-500/60" : ""
        }`}
      >
        <h2 className="cmd-text-primary text-xs font-semibold uppercase tracking-[0.16em]">
          Timer &amp; Reminder
        </h2>
        <form onSubmit={handleSetTimer} className="mt-3 space-y-2">
          <div className="flex gap-2">
            <input
              type="number"
              min="1"
              step="1"
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
              aria-label="Reminder minutes"
              className="cmd-elevated cmd-text-primary w-24 rounded-lg border px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              value={reminderMsg}
              onChange={(e) => setReminderMsg(e.target.value)}
              placeholder="Reminder message..."
              aria-label="Reminder message"
              className="cmd-elevated cmd-text-primary flex-1 rounded-lg border px-3 py-1.5 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={!connected || thinking || !reminderMsg.trim()}
            className="rounded-full px-4 py-1.5 text-xs font-semibold disabled:opacity-45"
            style={{
              backgroundColor: "var(--btn-primary-bg)",
              color: "var(--btn-primary-text)",
            }}
          >
            Set Reminder
          </button>
        </form>
      </section>
    </div>
  );
});
