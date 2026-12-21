import { memo } from "react";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { Orb } from "../components/Orb";
import { QuickActions } from "../components/QuickActions";
import { QuickActionsCard } from "../components/QuickActionsCard";
import { QuickTools } from "../components/QuickTools";
import { ToolLogPanel } from "../components/ToolLogPanel";
import { TranscriptPanel } from "../components/TranscriptPanel";

export const HomeView = memo(function HomeView({
  userName,
  status,
  connected,
  effectiveConnected,
  messages,
  toolCalls,
  confirmingClear,
  onRequestClear,
  onConfirmClear,
  onCancelClear,
  onSend,
  onRetry,
  onOpenApp,
  onOpenUrl,
  onNavigate,
  allowedApps,
  allowedUrls,
  speechSupported,
  speechListening,
  onToggleSpeech,
  onToast,
}) {
  return (
    <div className="panel-switch-enter flex h-full min-h-0 flex-col gap-4 min-[900px]:grid min-[900px]:grid-cols-12">
      <div className="order-1 flex min-h-0 flex-col gap-3 min-[900px]:order-2 min-[900px]:col-span-4">
        <div className="min-h-[19rem] flex-1">
          <ErrorBoundary inline title="Stage Error">
            <Orb
              status={status}
              connected={effectiveConnected}
              listening={speechListening}
              userName={userName}
            />
          </ErrorBoundary>
        </div>
        <QuickActionsCard
          connected={connected}
          thinking={status === "thinking"}
          onSelectAction={onSend}
        />
      </div>

      <div className="order-2 min-h-[20rem] min-[900px]:order-1 min-[900px]:col-span-4 min-[900px]:min-h-0">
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

      <div className="order-3 flex min-h-0 flex-col gap-3 min-[900px]:col-span-4 min-[900px]:overflow-y-auto min-[900px]:pr-0.5">
        <QuickTools
          onOpenApp={onOpenApp}
          onOpenUrl={onOpenUrl}
          onNavigate={onNavigate}
        />
        <QuickActions
          allowedApps={allowedApps}
          allowedUrls={allowedUrls}
          connected={connected}
          thinking={status === "thinking"}
          onOpenApp={onOpenApp}
          onOpenUrl={onOpenUrl}
          onTranslate={onSend}
          speechSupported={speechSupported}
          speechListening={speechListening}
          onToggleSpeech={onToggleSpeech}
          onToast={onToast}
        />
        <ToolLogPanel toolCalls={toolCalls} />
      </div>
    </div>
  );
});
