import { memo } from "react";

const TILES = [
  { id: "calc", label: "Calculator", tooltip: "Open Calculator app", action: "app", target: "calc" },
  { id: "calendar", label: "Calendar", tooltip: "Open Productivity > Calendar", action: "view", view: "productivity", section: "calendar" },
  { id: "notes", label: "Notes", tooltip: "Open Productivity > Notes", action: "view", view: "productivity", section: "notes" },
  { id: "music", label: "Music", tooltip: "Open YouTube Music", action: "url", target: "youtube_music" },
  { id: "youtube", label: "YouTube", tooltip: "Open YouTube", action: "url", target: "youtube" },
  { id: "google", label: "Google", tooltip: "Open Google", action: "url", target: "google" },
  { id: "settings", label: "Settings", tooltip: "Open Settings", action: "view", view: "settings" },
  { id: "alarm", label: "Alarm", tooltip: "Open Productivity > Timer", action: "view", view: "productivity", section: "timer" },
  { id: "assistant", label: "AI Chat", tooltip: "Open AI Assistant", action: "view", view: "assistant" },
];

function TileIcon({ id }) {
  const paths = {
    calc: "M7 4h10a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm2 4h6m-6 4h2m2 0h2m-6 4h2m2 0h2",
    calendar: "M4 7h16v12H4zM8 3v4M16 3v4M4 11h16",
    notes: "M6 4h9l5 5v11H6zM15 4v5h5",
    music: "M9 18V6l10-2v12M9 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm10-2a2 2 0 1 1-4 0 2 2 0 0 1 4 0z",
    youtube: "M4 7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3zm6 3l5 3-5 3z",
    google: "M12 12h8a8 8 0 1 1-2.3-5.6",
    settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0-5v2m0 14v2M4 12H2m20 0h-2",
    alarm: "M12 7v5l3 2M12 20a7 7 0 1 0 0-14 7 7 0 0 0 0 14z",
    assistant: "M4 6h16v10H8l-4 4z",
  };

  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d={paths[id] || paths.assistant} />
    </svg>
  );
}

export const QuickTools = memo(function QuickTools({
  onOpenApp,
  onOpenUrl,
  onNavigate,
}) {
  const handleTile = (tile) => {
    if (tile.action === "app") {
      onOpenApp?.(tile.target);
    } else if (tile.action === "url") {
      onOpenUrl?.(tile.target);
    } else {
      onNavigate?.(tile.view, tile.section);
    }
  };

  return (
    <section
      aria-label="Quick tools grid"
      className="glass-card cmd-card border p-3.5"
    >
      <h2 className="cmd-text-muted mb-2.5 text-[11px] font-semibold uppercase tracking-[0.16em]">
        Quick Tools
      </h2>
      <div className="grid grid-cols-3 gap-2">
        {TILES.map((tile) => (
          <button
            key={tile.id}
            type="button"
            title={tile.tooltip}
            aria-label={tile.label}
            onClick={() => handleTile(tile)}
            className="quick-chip cmd-elevated cmd-text-secondary flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-[11px] font-medium"
          >
            <TileIcon id={tile.id} />
            <span className="truncate">{tile.label}</span>
          </button>
        ))}
      </div>
    </section>
  );
});
