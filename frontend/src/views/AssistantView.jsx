import { memo } from "react";
import { ToolLogPanel } from "../components/ToolLogPanel";
import { TranscriptPanel } from "../components/TranscriptPanel";

export const AssistantView = memo(function AssistantView({
  messages,
  toolCalls,
  status,
  connected,
  confirmingClear,
  onRequestClear,
  onConfirmClear,
  onCancelClear,
  onSend,
  onRetry,
}) {
  return (
    <div className="panel-switch-enter flex h-full min-h-0 flex-col gap-4 min-[900px]:grid min-[900px]:grid-cols-12">
      <div className="min-h-[22rem] flex-1 min-[900px]:col-span-8 min-[900px]:min-h-0">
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
      </div>
      <div className="flex min-h-[16rem] flex-col min-[900px]:col-span-4 min-[900px]:min-h-0">
        <ToolLogPanel toolCalls={toolCalls} />
      </div>
    </div>
  );
});
