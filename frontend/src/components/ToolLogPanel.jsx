import { useEffect, useRef } from "react";

const MAX_RESULT_LENGTH = 140;

function truncateResult(text) {
  if (!text) {
    return "(empty)";
  }
  if (text.length <= MAX_RESULT_LENGTH) {
    return text;
  }
  return `${text.slice(0, MAX_RESULT_LENGTH)}...`;
}

export function ToolLogPanel({ toolCalls }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [toolCalls]);

  return (
    <section className="flex h-full min-h-0 flex-col rounded-2xl border border-slate-800/80 bg-slate-900/50">
      <header className="flex items-center justify-between border-b border-slate-800/80 px-4 py-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
          Tool-Call Log
        </h2>
        <span className="rounded-md bg-slate-800 px-2 py-0.5 text-xs text-slate-400">
          {toolCalls.length}
        </span>
      </header>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
        {toolCalls.length === 0 ? (
          <div className="flex h-full items-center justify-center text-center text-sm text-slate-500">
            Tool calls and results will appear here.
          </div>
        ) : (
          toolCalls.map((entry) => (
            <div
              key={entry.id}
              className="rounded-xl border border-slate-800 bg-slate-950/70 p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-mono text-xs font-semibold text-amber-300">
                  {entry.name}
                </span>
                <span className="shrink-0 font-mono text-[11px] text-slate-500">
                  {entry.timestamp}
                </span>
              </div>
              <p
                title={entry.result}
                className="mt-1.5 break-words font-sans text-xs leading-relaxed text-slate-300"
              >
                {truncateResult(entry.result)}
              </p>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>
    </section>
  );
}
