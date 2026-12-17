import { useEffect, useRef } from "react";

const ROLE_STYLES = {
  user: {
    container: "items-end",
    bubble:
      "border border-sky-500/30 bg-sky-500/15 text-slate-100 rounded-2xl rounded-br-sm",
    label: "You",
    labelClass: "text-sky-400",
  },
  assistant: {
    container: "items-start",
    bubble:
      "border border-slate-700/80 bg-slate-800/80 text-slate-100 rounded-2xl rounded-bl-sm",
    label: "Jarvis",
    labelClass: "text-emerald-400",
  },
  error: {
    container: "items-start",
    bubble:
      "border border-rose-500/40 bg-rose-950/50 text-rose-200 rounded-2xl rounded-bl-sm",
    label: "Error",
    labelClass: "text-rose-400",
  },
};

export function TranscriptPanel({ messages }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <section className="flex h-full min-h-0 flex-col rounded-2xl border border-slate-800/80 bg-slate-900/50">
      <header className="flex items-center justify-between border-b border-slate-800/80 px-4 py-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
          Live Transcript
        </h2>
        <span className="rounded-md bg-slate-800 px-2 py-0.5 text-xs text-slate-400">
          {messages.length}
        </span>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto p-4 font-sans">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-center text-sm text-slate-500">
            Send a message in English or Tamil to start the conversation.
          </div>
        ) : (
          messages.map((msg) => {
            const style = ROLE_STYLES[msg.role] || ROLE_STYLES.assistant;
            return (
              <div key={msg.id} className={`flex flex-col ${style.container}`}>
                <div className="mb-1 flex items-center gap-2 px-1 text-[11px] text-slate-500">
                  <span className={`font-medium ${style.labelClass}`}>
                    {style.label}
                  </span>
                  <span>{msg.timestamp}</span>
                </div>
                <div
                  className={`max-w-[90%] whitespace-pre-wrap break-words px-3.5 py-2.5 text-sm leading-relaxed ${style.bubble}`}
                >
                  {msg.text}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>
    </section>
  );
}
