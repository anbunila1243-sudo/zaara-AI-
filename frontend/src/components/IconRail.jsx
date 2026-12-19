function ChatIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4V6z" />
    </svg>
  );
}

function ToolsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17v3h3l5.3-5.3a4 4 0 0 0 5.4-5.4l-2.2 2.2-2-2 2.2-2.2z" />
    </svg>
  );
}

function MemoryIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <rect x="6" y="6" width="12" height="12" rx="2" />
      <path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" />
    </svg>
  );
}

function MicRailIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1" />
    </svg>
  );
}

const RAIL_ITEMS = [
  { id: "chat", label: "Chat", functional: true, Icon: ChatIcon },
  { id: "tools", label: "Tools", functional: true, Icon: ToolsIcon },
  { id: "memory", label: "Memory (coming soon)", functional: false, Icon: MemoryIcon },
  { id: "voice", label: "Voice (coming soon)", functional: false, Icon: MicRailIcon },
  { id: "settings", label: "Settings (coming soon)", functional: false, Icon: SettingsIcon },
];

export function IconRail({ activeSection, onSelectSection }) {
  return (
    <nav
      aria-label="Command center navigation"
      className="cmd-card flex shrink-0 flex-row items-center justify-center gap-2 border p-2 min-[1100px]:w-16 min-[1100px]:flex-col min-[1100px]:justify-start min-[1100px]:py-4"
    >
      {RAIL_ITEMS.map(({ id, label, functional, Icon }) => {
        const isActive = activeSection === id;
        return (
          <button
            key={id}
            type="button"
            title={label}
            aria-label={label}
            aria-disabled={!functional || undefined}
            aria-pressed={functional ? isActive : undefined}
            onClick={() => {
              if (functional) {
                onSelectSection?.(id);
              }
            }}
            className={`flex h-10 w-10 items-center justify-center rounded-xl border transition ${
              functional ? "cursor-pointer" : "cursor-default opacity-50"
            }`}
            style={{
              backgroundColor: isActive
                ? "var(--status-idle-bg)"
                : "transparent",
              borderColor: isActive
                ? "var(--accent)"
                : "transparent",
              color: isActive ? "var(--accent-bright)" : "var(--text-muted)",
              boxShadow: isActive ? "0 0 14px var(--accent-ring)" : "none",
            }}
          >
            <Icon />
          </button>
        );
      })}
    </nav>
  );
}
