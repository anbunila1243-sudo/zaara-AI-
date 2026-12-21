import { useCallback, useEffect, useRef, useState } from "react";
import { openAllowlistedApp, openUrlTarget } from "./api/client";
import { MessageInput } from "./components/MessageInput";
import { Sidebar } from "./components/Sidebar";
import { ToastStack } from "./components/ToastStack";
import { TopBar } from "./components/TopBar";
import { ViewRouter } from "./components/ViewRouter";
import { Waveform } from "./components/Waveform";
import { useDashboardSettings } from "./hooks/useDashboardSettings";
import { useNetworkOnline } from "./hooks/useNetworkOnline";
import { useSessionMetrics } from "./hooks/useSessionMetrics";
import { useSpeakReplies } from "./hooks/useSpeakReplies";
import { useSpeechInput } from "./hooks/useSpeechInput";
import { useSystemTelemetry } from "./hooks/useSystemTelemetry";
import { useToasts } from "./hooks/useToasts";
import { useChat } from "./state/useChat";

function getInitialTheme() {
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: light)").matches
      ? "light"
      : "dark";
  }
  return "dark";
}

export default function App() {
  const { messages, status, toolCalls, connected, send, retryLast, clear } =
    useChat();
  const browserOnline = useNetworkOnline();
  const effectiveConnected = connected && browserOnline;
  const { connectedAt, lastReplyMs, markSend } = useSessionMetrics({
    connected: effectiveConnected,
    messages,
  });
  const { settings, allowedApps, allowedUrls, saveSetting } =
    useDashboardSettings();
  const telemetry = useSystemTelemetry(true);
  const { toasts, addToast, dismissToast } = useToasts();

  const [theme, setTheme] = useState(getInitialTheme);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [activeView, setActiveView] = useState("home");
  const [productivitySection, setProductivitySection] = useState(null);
  const [dictatedDraft, setDictatedDraft] = useState(null);
  const draftSeqRef = useRef(0);

  const handleSpeechTranscript = useCallback((text) => {
    draftSeqRef.current += 1;
    setDictatedDraft({ id: draftSeqRef.current, text });
  }, []);

  const handleSpeechError = useCallback(
    (message) => addToast(message, "error"),
    [addToast],
  );

  const speech = useSpeechInput({
    onTranscript: handleSpeechTranscript,
    onError: handleSpeechError,
  });

  useSpeakReplies(messages, String(settings.tts_enabled).toLowerCase() === "true");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const handleSend = useCallback(
    (text) => {
      const sent = send(text);
      if (sent) {
        markSend();
      }
      return sent;
    },
    [send, markSend],
  );

  const handleRetry = useCallback(
    (errorId) => {
      const sent = retryLast(errorId);
      if (sent) {
        markSend();
      }
      return sent;
    },
    [retryLast, markSend],
  );

  const handleNavigate = useCallback((view, section = null) => {
    setActiveView(view);
    setProductivitySection(section);
  }, []);

  const handleSelectView = useCallback(
    (view) => {
      handleNavigate(view, null);
    },
    [handleNavigate],
  );

  const handleOpenApp = useCallback(
    async (name) => {
      try {
        const res = await openAllowlistedApp(name);
        addToast(res.message || `Opened ${name}`);
      } catch (err) {
        addToast(err?.message || `Failed to open ${name}`, "error");
      }
    },
    [addToast],
  );

  const handleOpenUrl = useCallback(
    async (target) => {
      try {
        const res = await openUrlTarget(target);
        addToast(`Opened ${res.opened}`);
      } catch (err) {
        addToast(err?.message || `Failed to open ${target}`, "error");
      }
    },
    [addToast],
  );

  const handleRequestClear = useCallback(() => {
    if (messages.length > 0) {
      setConfirmingClear(true);
    }
  }, [messages.length]);

  const handleConfirmClear = useCallback(() => {
    clear();
    setConfirmingClear(false);
  }, [clear]);

  const handleCancelClear = useCallback(() => {
    setConfirmingClear(false);
  }, []);

  const handleResetView = useCallback(() => {
    setActiveView("home");
    setProductivitySection(null);
  }, []);

  const waveformState = speech.listening
    ? "listening"
    : effectiveConnected && status === "thinking"
      ? "thinking"
      : "idle";

  return (
    <div
      data-theme={theme}
      className={`${theme === "dark" ? "dark" : ""} cmd-backdrop flex h-dvh min-h-screen flex-col overflow-hidden`}
    >
      <TopBar
        connected={connected}
        browserOnline={browserOnline}
        status={status}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 pb-44 min-[900px]:flex-row min-[900px]:overflow-hidden min-[900px]:pb-4">
        <Sidebar activeView={activeView} onSelectView={handleSelectView} />

        <main className="min-h-0 flex-1">
          <ViewRouter
            activeView={activeView}
            productivitySection={productivitySection}
            settings={settings}
            allowedApps={allowedApps}
            allowedUrls={allowedUrls}
            telemetry={telemetry}
            messages={messages}
            toolCalls={toolCalls}
            status={browserOnline ? status : "offline"}
            connected={connected}
            effectiveConnected={effectiveConnected}
            browserOnline={browserOnline}
            connectedAt={connectedAt}
            lastReplyMs={lastReplyMs}
            confirmingClear={confirmingClear}
            onRequestClear={handleRequestClear}
            onConfirmClear={handleConfirmClear}
            onCancelClear={handleCancelClear}
            onSend={handleSend}
            onRetry={handleRetry}
            onOpenApp={handleOpenApp}
            onOpenUrl={handleOpenUrl}
            onNavigate={handleNavigate}
            onSaveSetting={saveSetting}
            onResetView={handleResetView}
            theme={theme}
            onToggleTheme={handleToggleTheme}
            speechSupported={speech.supported}
            speechListening={speech.listening}
            onToggleSpeech={speech.toggleListening}
            onToast={addToast}
          />
        </main>
      </div>

      <footer className="cmd-header fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-20 shrink-0 border-t px-4 pt-2 pb-2.5 min-[900px]:static min-[900px]:z-auto min-[900px]:pt-2 min-[900px]:pb-[max(0.85rem,env(safe-area-inset-bottom))]">
        <Waveform state={waveformState} className="mb-1.5" />
        <MessageInput
          connected={connected}
          thinking={status === "thinking"}
          onSend={handleSend}
          onRequestClear={handleRequestClear}
          speechSupported={speech.supported}
          speechListening={speech.listening}
          onToggleSpeech={speech.toggleListening}
          dictatedDraft={dictatedDraft}
        />
      </footer>
    </div>
  );
}
