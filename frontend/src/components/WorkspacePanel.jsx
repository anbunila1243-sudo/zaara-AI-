import { memo } from "react";
import { SettingsPanel } from "./SettingsPanel";
import { SystemMonitorPanel } from "./SystemMonitorPanel";
import { ToolLogPanel } from "./ToolLogPanel";
import { TranscriptPanel } from "./TranscriptPanel";
import { VoiceAssistantPanel } from "./VoiceAssistantPanel";

export const WorkspacePanel = memo(function WorkspacePanel({
  activePanel,
  messages,
  toolCalls,
  status,
  connected,
  browserOnline,
  connectedAt,
  lastReplyMs,
  confirmingClear,
  onRequestClear,
  onConfirmClear,
  onCancelClear,
  onSend,
  onRetry,
  speechSupported,
  speechListening,
  speechTranscript,
  onToggleListening,
  theme,
  onToggleTheme,
  onResetView,
}) {
  const latestUserText =
    [...messages].reverse().find((item) => item.role === "user")?.text || "";

  return (
    <div key={activePanel} className="panel-switch-enter h-full">
      {activePanel === "tools" ? (
        <ToolLogPanel toolCalls={toolCalls} highlighted />
      ) : activePanel === "monitor" ? (
        <SystemMonitorPanel
          connected={connected}
          browserOnline={browserOnline}
          connectedAt={connectedAt}
          lastReplyMs={lastReplyMs}
          messageCount={messages.length}
          toolCount={toolCalls.length}
        />
      ) : activePanel === "voice" ? (
        <VoiceAssistantPanel
          speechSupported={speechSupported}
          speechListening={speechListening}
          status={status}
          lastTranscript={speechTranscript || latestUserText}
          onToggleListening={onToggleListening}
        />
      ) : activePanel === "settings" ? (
        <SettingsPanel
          theme={theme}
          onToggleTheme={onToggleTheme}
          onResetView={onResetView}
        />
      ) : (
        <TranscriptPanel
          messages={messages}
          thinking={status === "thinking"}
          connected={connected}
          highlighted
          confirmingClear={confirmingClear}
          onRequestClear={onRequestClear}
          onConfirmClear={onConfirmClear}
          onCancelClear={onCancelClear}
          onSendSuggestion={onSend}
          onRetry={onRetry}
        />
      )}
    </div>
  );
});
