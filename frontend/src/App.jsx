import { MessageInput } from "./components/MessageInput";
import { StatusOrb } from "./components/StatusOrb";
import { ToolLogPanel } from "./components/ToolLogPanel";
import { TranscriptPanel } from "./components/TranscriptPanel";
import { useJarvisSocket } from "./hooks/useJarvisSocket";

export default function App() {
  const { connected, assistantState, messages, toolCalls, sendUserText } =
    useJarvisSocket();

  return (
    <div className="flex h-screen flex-col bg-slate-950 text-slate-100">
      <header className="flex items-center justify-between border-b border-slate-800/80 bg-slate-900/40 px-6 py-3.5">
        <div className="flex items-center gap-3">
          <span className="h-2.5 w-2.5 rounded-full bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.8)]" />
          <h1 className="text-base font-semibold tracking-wide text-slate-100">
            JARVIS
          </h1>
          <span className="hidden text-xs text-slate-500 sm:inline">
            Local Bilingual Assistant
          </span>
        </div>

        <div
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${
            connected
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-rose-500/30 bg-rose-500/10 text-rose-300"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              connected ? "bg-emerald-400" : "bg-rose-400"
            }`}
          />
          {connected ? "connected" : "disconnected"}
        </div>
      </header>

      <main className="grid min-h-0 flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-12">
        <div className="min-h-0 lg:col-span-4">
          <TranscriptPanel messages={messages} />
        </div>

        <div className="min-h-[18rem] lg:col-span-4">
          <StatusOrb state={assistantState} connected={connected} />
        </div>

        <div className="min-h-0 lg:col-span-4">
          <ToolLogPanel toolCalls={toolCalls} />
        </div>
      </main>

      <footer className="px-4 pb-4">
        <MessageInput
          connected={connected}
          thinking={assistantState === "thinking"}
          onSend={sendUserText}
        />
      </footer>
    </div>
  );
}
