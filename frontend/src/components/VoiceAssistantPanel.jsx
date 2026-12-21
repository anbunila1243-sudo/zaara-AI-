import { memo } from "react";
import { SystemStatusCard } from "./SystemStatusCard";

export const VoiceAssistantPanel = memo(function VoiceAssistantPanel({
  speechSupported,
  speechListening,
  status,
  lastTranscript,
  onToggleListening,
  connected,
}) {
  const listeningState = !speechSupported
    ? "Unavailable"
    : speechListening
      ? "Listening"
      : status === "thinking"
        ? "Thinking"
        : "Idle";

  const transcriptDisplay = lastTranscript || "—";
  const transcriptTooltip = lastTranscript
    ? "Most recent voice or user transcript from this browser session."
    : "No transcript has been recorded in this session yet.";

  return (
    <section
      aria-label="Voice assistant"
      className="glass-card cmd-card flex h-full min-h-[18rem] flex-col border"
    >
      <header
        className="border-b px-4 py-3"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <h2 className="cmd-text-primary text-xs font-semibold uppercase tracking-[0.16em]">
          Voice Assistant
        </h2>
        <p className="cmd-text-muted mt-0.5 text-[11px]">
          Browser speech dictation (en-IN) status.
        </p>
      </header>

      <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <SystemStatusCard
            label="Mic Support"
            value={speechSupported ? "Web Speech API" : "Unsupported"}
            tooltip={
              speechSupported
                ? "Browser Web Speech API (en-IN) is available."
                : "Voice input not supported in this browser."
            }
            tone={speechSupported ? "good" : "warn"}
          />
          <SystemStatusCard
            label="Listening State"
            value={listeningState}
            tooltip="Current browser dictation state."
          />
        </div>

        <div
          title={transcriptTooltip}
          className="cmd-elevated rounded-xl border p-3"
        >
          <p className="cmd-text-muted text-[10px] font-semibold uppercase tracking-[0.14em]">
            Last Transcript
          </p>
          <p className="cmd-text-primary mt-1.5 break-words text-sm">
            {transcriptDisplay}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={!speechSupported}
            onClick={onToggleListening}
            title={
              speechSupported
                ? speechListening
                  ? "Stop voice dictation"
                  : "Start voice dictation (en-IN)"
                : "Voice input not supported in this browser"
            }
            className="rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] transition disabled:cursor-not-allowed disabled:opacity-45"
            style={{
              backgroundColor: speechListening
                ? "var(--accent-bright)"
                : "var(--btn-primary-bg)",
              color: "var(--btn-primary-text)",
            }}
          >
            {speechListening ? "Stop Listening" : "Start Dictation"}
          </button>
        </div>

        <p className="cmd-elevated cmd-text-secondary mt-auto rounded-xl border p-3 text-xs leading-relaxed">
          Note: The backend voice loop (CLI microphone, Whisper STT, and edge-tts audio) runs separately on your local machine from this browser dashboard.
        </p>
      </div>
    </section>
  );
});
