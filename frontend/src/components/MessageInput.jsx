import { useState } from "react";

export function MessageInput({ connected, thinking, onSend }) {
  const [text, setText] = useState("");

  const canSend = connected && text.trim().length > 0;

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!canSend) {
      return;
    }
    const sent = onSend(text);
    if (sent) {
      setText("");
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex items-center gap-3 rounded-2xl border border-slate-800/80 bg-slate-900/70 p-3"
    >
      <input
        type="text"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={
          connected
            ? thinking
              ? "Jarvis is thinking..."
              : "Ask Jarvis in English or Tamil..."
            : "Disconnected — waiting to reconnect..."
        }
        aria-label="Message Jarvis"
        className="flex-1 bg-transparent px-2 py-1.5 font-sans text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
      />
      <button
        type="submit"
        disabled={!canSend}
        className="rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
      >
        Send
      </button>
    </form>
  );
}
