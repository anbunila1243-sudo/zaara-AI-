import { memo } from "react";

export const SystemStatusCard = memo(function SystemStatusCard({
  label,
  value,
  tooltip,
  tone = "neutral",
}) {
  const toneColor =
    tone === "good"
      ? "var(--status-connected-text)"
      : tone === "warn"
        ? "var(--status-disconnected-text)"
        : "var(--text-primary)";

  return (
    <div
      title={tooltip}
      className="glass-card cmd-card border px-3 py-2.5"
    >
      <p className="cmd-text-muted truncate text-[10px] font-semibold uppercase tracking-[0.14em]">
        {label}
      </p>
      <p
        className="mt-1 truncate text-sm font-semibold"
        style={{ color: toneColor }}
      >
        {value}
      </p>
    </div>
  );
});
