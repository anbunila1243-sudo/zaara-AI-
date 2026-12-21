import { memo } from "react";
import { NavItem } from "./NavItem";

function HomeIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5z" />
    </svg>
  );
}

function AssistantIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4V6z" />
    </svg>
  );
}

function SystemIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M3 12h4l2.5-6 4 12 2.5-6H21" />
    </svg>
  );
}

function ProductivityIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M9 12l2 2 4-4" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 10v6M12 7h.01" />
    </svg>
  );
}

function MultimediaIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <polygon points="10 8 16 12 10 16 10 8" fill="currentColor" stroke="none" />
    </svg>
  );
}

function SecurityIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M12 3l7 3v5c0 4.5-3 8.3-7 9.8C8 19.3 5 15.5 5 11V6l7-3z" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1" />
    </svg>
  );
}

export const SIDEBAR_ITEMS = [
  { id: "home", label: "Home", shortLabel: "Home", Icon: HomeIcon },
  { id: "assistant", label: "AI Assistant", shortLabel: "AI", Icon: AssistantIcon },
  { id: "system", label: "System Control", shortLabel: "System", Icon: SystemIcon },
  { id: "productivity", label: "Productivity", shortLabel: "Tasks", Icon: ProductivityIcon },
  { id: "information", label: "Information", shortLabel: "Info", Icon: InfoIcon },
  { id: "multimedia", label: "Multimedia", shortLabel: "Media", Icon: MultimediaIcon },
  { id: "security", label: "Security", shortLabel: "Shield", Icon: SecurityIcon },
  { id: "settings", label: "Settings", shortLabel: "Settings", Icon: SettingsIcon },
];

export const Sidebar = memo(function Sidebar({ activeView, onSelectView }) {
  return (
    <nav
      aria-label="Command center navigation"
      className="cmd-header fixed inset-x-0 bottom-0 z-30 grid shrink-0 grid-cols-8 gap-1 border-t px-1.5 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] min-[900px]:static min-[900px]:z-auto min-[900px]:flex min-[900px]:w-16 min-[900px]:flex-col min-[900px]:items-center min-[900px]:justify-start min-[900px]:gap-1.5 min-[900px]:rounded-2xl min-[900px]:border min-[900px]:px-2 min-[900px]:py-3"
      style={{ borderColor: "var(--border-card)" }}
    >
      {SIDEBAR_ITEMS.map(({ id, label, shortLabel, Icon }) => (
        <NavItem
          key={id}
          id={id}
          label={label}
          shortLabel={shortLabel}
          active={activeView === id}
          onSelect={onSelectView}
          Icon={Icon}
        />
      ))}
    </nav>
  );
});
