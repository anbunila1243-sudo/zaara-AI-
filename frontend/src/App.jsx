import { useCallback, useEffect, useRef, useState } from "react";
import { ClockCard } from "./components/ClockCard";
import { HeaderBar } from "./components/HeaderBar";
import { IconRail } from "./components/IconRail";
import { MessageInput } from "./components/MessageInput";
import { QuickActionsCard } from "./components/QuickActionsCard";
import { StatusOrb } from "./components/StatusOrb";
import { ToolLogPanel } from "./components/ToolLogPanel";
import { TranscriptPanel } from "./components/TranscriptPanel";
import { useChat } from "./state/useChat";

function getInitialTheme() {
  if (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function"
  ) {
    return window.matchMedia("(prefers-color-scheme: light)").matches
      ? "light"
      : "dark";
  }
  return "dark";
}

export default function App() {
  const { messages, status, toolCalls, connected, send, retryLast, clear } =
    useChat();
  const [theme, setTheme] = useState(getInitialTheme);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [activeSection, setActiveSection] = useState("chat");

  const chatSectionRef = useRef(null);
  const toolsSectionRef = useRef(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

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

  const handleSelectSection = useCallback((section) => {
    setActiveSection(section);
    const target =
      section === "tools" ? toolsSectionRef.current : chatSectionRef.current;
    target?.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
  }, []);

  return (
    <div
      data-theme={theme}
      className={`${theme === "dark" ? "dark" : ""} cmd-backdrop flex h-dvh min-h-screen flex-col overflow-hidden`}
    >
      <HeaderBar
        connected={connected}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 min-[1100px]:flex-row min-[1100px]:overflow-hidden">
        <IconRail
          activeSection={activeSection}
          onSelectSection={handleSelectSection}
        />

        <main className="flex min-h-0 flex-1 flex-col gap-4 min-[1100px]:grid min-[1100px]:grid-cols-12">
          <div className="order-1 min-h-[19rem] min-[1100px]:order-2 min-[1100px]:col-span-4 min-[1100px]:min-h-0">
            <StatusOrb status={status} connected={connected} />
          </div>

          <div
            ref={chatSectionRef}
            className="order-2 min-h-[20rem] min-[1100px]:order-1 min-[1100px]:col-span-4 min-[1100px]:min-h-0"
          >
            <TranscriptPanel
              messages={messages}
              thinking={status === "thinking"}
              connected={connected}
              highlighted={activeSection === "chat"}
              confirmingClear={confirmingClear}
              onRequestClear={handleRequestClear}
              onConfirmClear={handleConfirmClear}
              onCancelClear={handleCancelClear}
              onSendSuggestion={send}
              onRetry={retryLast}
            />
          </div>

          <div className="contents min-[1100px]:order-3 min-[1100px]:col-span-4 min-[1100px]:flex min-[1100px]:min-h-0 min-[1100px]:flex-col min-[1100px]:gap-4">
            <div className="order-5 min-[1100px]:order-1">
              <ClockCard />
            </div>

            <div
              ref={toolsSectionRef}
              className="order-3 flex min-h-[15rem] flex-col min-[1100px]:order-2 min-[1100px]:min-h-0 min-[1100px]:flex-1"
            >
              <ToolLogPanel
                toolCalls={toolCalls}
                highlighted={activeSection === "tools"}
              />
            </div>

            <div className="order-4 min-[1100px]:order-3">
              <QuickActionsCard
                connected={connected}
                thinking={status === "thinking"}
                onSelectAction={send}
              />
            </div>
          </div>
        </main>
      </div>

      <footer className="cmd-header shrink-0 border-t px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <MessageInput
          connected={connected}
          thinking={status === "thinking"}
          onSend={send}
          onRequestClear={handleRequestClear}
        />
      </footer>
    </div>
  );
}
