import { memo, useEffect, useState } from "react";
import { formatDuration } from "../lib/formatDuration";
import { formatLastReply } from "../lib/formatLastReply";
import { SystemStatusCard } from "./SystemStatusCard";

const LiveConnectedDuration = memo(function LiveConnectedDuration({
  connected,
  connectedAt,
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!connected || connectedAt === null) {
      return undefined;
    }
    setNow(Date.now());
    const id = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, [connected, connectedAt]);

  const formatted =
    connected && connectedAt !== null ? formatDuration(now - connectedAt) : "—";
  const tooltip =
    connected && connectedAt !== null
      ? "Elapsed time since this WebSocket connection opened."
      : "Not connected to the backend WebSocket yet.";

  return (
    <SystemStatusCard
      label="Connected Since"
      value={formatted}
      tooltip={tooltip}
    />
  );
});

export const SystemMonitorPanel = memo(function SystemMonitorPanel({
  connected,
  browserOnline = true,
  connectedAt,
  lastReplyMs,
  messageCount,
  toolCount,
}) {
  const connectionValue = !browserOnline
    ? "Offline"
    : connected
      ? "Connected"
      : "Reconnecting";

  const replyValue = formatLastReply(lastReplyMs);
  const replyTooltip =
    replyValue === "—"
      ? "Measured in the browser once a Zaara reply arrives in this session."
      : "Browser-measured time from message send to reply event.";

  return (
    <section
      aria-label="System monitor"
      className="glass-card cmd-card flex h-full min-h-[18rem] flex-col border"
    >
      <header
        className="border-b px-4 py-3"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <h2 className="cmd-text-primary text-xs font-semibold uppercase tracking-[0.16em]">
          System Monitor
        </h2>
        <p className="cmd-text-muted mt-0.5 text-[11px]">
          Browser-measured WebSocket and session telemetry.
        </p>
      </header>

      <div className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto p-4 sm:grid-cols-2">
        <SystemStatusCard
          label="Connection State"
          value={connectionValue}
          tooltip="Current WebSocket link status to ws://127.0.0.1:8000/ws."
          tone={connected && browserOnline ? "good" : "warn"}
        />
        <LiveConnectedDuration
          connected={connected && browserOnline}
          connectedAt={connectedAt}
        />
        <SystemStatusCard
          label="Last Reply Time"
          value={replyValue}
          tooltip={replyTooltip}
        />
        <SystemStatusCard
          label="Messages (Session)"
          value={String(messageCount)}
          tooltip="Total messages in this browser session."
        />
        <SystemStatusCard
          label="Tools Used (Session)"
          value={String(toolCount)}
          tooltip="Total tool calls logged in this browser session."
        />
      </div>
    </section>
  );
});
