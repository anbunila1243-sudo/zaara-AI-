import { memo } from "react";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { AssistantView } from "../views/AssistantView";
import { HomeView } from "../views/HomeView";
import { InformationView } from "../views/InformationView";
import { MultimediaView } from "../views/MultimediaView";
import { ProductivityView } from "../views/ProductivityView";
import { SecurityView } from "../views/SecurityView";
import { SettingsView } from "../views/SettingsView";
import { SystemView } from "../views/SystemView";

export const ViewRouter = memo(function ViewRouter(props) {
  const { activeView, productivitySection } = props;

  const renderView = () => {
    switch (activeView) {
      case "assistant":
        return (
          <AssistantView
            messages={props.messages}
            toolCalls={props.toolCalls}
            status={props.status}
            connected={props.connected}
            confirmingClear={props.confirmingClear}
            onRequestClear={props.onRequestClear}
            onConfirmClear={props.onConfirmClear}
            onCancelClear={props.onCancelClear}
            onSend={props.onSend}
            onRetry={props.onRetry}
          />
        );
      case "system":
        return (
          <SystemView
            telemetry={props.telemetry}
            connected={props.connected}
            browserOnline={props.browserOnline}
            connectedAt={props.connectedAt}
            lastReplyMs={props.lastReplyMs}
          />
        );
      case "productivity":
        return (
          <ProductivityView
            focusSection={productivitySection}
            connected={props.connected}
            thinking={props.status === "thinking"}
            onSend={props.onSend}
            onToast={props.onToast}
          />
        );
      case "information":
        return (
          <InformationView
            settings={props.settings}
            onSaveSetting={props.onSaveSetting}
            onToast={props.onToast}
          />
        );
      case "multimedia":
        return (
          <MultimediaView
            connected={props.connected}
            thinking={props.status === "thinking"}
            onOpenUrl={props.onOpenUrl}
            onSend={props.onSend}
            speechSupported={props.speechSupported}
            speechListening={props.speechListening}
            onToggleSpeech={props.onToggleSpeech}
          />
        );
      case "security":
        return (
          <SecurityView
            telemetry={props.telemetry}
            allowedApps={props.allowedApps}
            allowedUrls={props.allowedUrls}
          />
        );
      case "settings":
        return (
          <SettingsView
            settings={props.settings}
            theme={props.theme}
            onToggleTheme={props.onToggleTheme}
            onSaveSetting={props.onSaveSetting}
            onResetView={props.onResetView}
            onToast={props.onToast}
          />
        );
      default:
        return (
          <HomeView
            userName={props.settings.user_name}
            status={props.status}
            connected={props.connected}
            effectiveConnected={props.effectiveConnected}
            messages={props.messages}
            toolCalls={props.toolCalls}
            confirmingClear={props.confirmingClear}
            onRequestClear={props.onRequestClear}
            onConfirmClear={props.onConfirmClear}
            onCancelClear={props.onCancelClear}
            onSend={props.onSend}
            onRetry={props.onRetry}
            onOpenApp={props.onOpenApp}
            onOpenUrl={props.onOpenUrl}
            onNavigate={props.onNavigate}
            allowedApps={props.allowedApps}
            allowedUrls={props.allowedUrls}
            speechSupported={props.speechSupported}
            speechListening={props.speechListening}
            onToggleSpeech={props.onToggleSpeech}
            onToast={props.onToast}
          />
        );
    }
  };

  return (
    <ErrorBoundary key={activeView} inline title="View Error">
      {renderView()}
    </ErrorBoundary>
  );
});
