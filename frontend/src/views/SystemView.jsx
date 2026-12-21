import { memo, useEffect, useState } from "react";
import { Sparkline } from "../components/Sparkline";
import { SystemStatusCard } from "../components/SystemStatusCard";
import { formatDuration } from "../lib/formatDuration";
import { formatLastReply } from "../lib/formatLastReply";

const ConnectedTimerCard = memo(function ConnectedTimerCard({
  connected,
  browserOnline,
  connectedAt,
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!connected || !browserOnline || connectedAt === null) {
      return undefined;
    }
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [connected, browserOnline, connectedAt]);

  const active = connected && browserOnline && connectedAt !== null;
  const connLabel = !browserOnline
    ? "Offline"
    : connected
      ? "Connected"
      : "Reconnecting";

  return (
    <SystemStatusCard
      label={`Connection · ${connLabel}`}
      value={active ? formatDuration(now - connectedAt) : "—"}
      tooltip={
        active
          ? "Elapsed time since WebSocket opened."
          : "WebSocket is not connected yet."
      }
      tone={active ? "good" : "warn"}
    />
  );
});

const MetricSparkCard = memo(function MetricSparkCard({
  title,
  value,
  history,
  tooltip,
}) {
  return (
    <div
      title={tooltip}
      className="glass-card cmd-card flex flex-col justify-between border p-4"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="cmd-text-muted text-[11px] font-semibold uppercase tracking-[0.14em]">
          {title}
        </h3>
        <span className="cmd-text-primary text-lg font-semibold">{value}</span>
      </div>
      <Sparkline values={history} label={`${title} sparkline`} />
    </div>
  );
});

export const SystemView = memo(function SystemView({
  telemetry,
  connected,
  browserOnline,
  connectedAt,
  lastReplyMs,
}) {
  const { snapshot, cpuHistory, ramHistory, diskHistory } = telemetry;

  const batteryDisplay = !snapshot
    ? "—"
    : snapshot.battery === null
      ? snapshot.note
        ? "—"
        : "No battery"
      : `${snapshot.battery.percent}% (${snapshot.battery.charging ? "Charging" : "On battery"})`;

  const replyLabel = formatLastReply(lastReplyMs);
  const waitTip = "Waiting for GET /api/system response.";
  const publicNote = snapshot?.note || waitTip;

  return (
    <section
      aria-label="System control"
      className="panel-switch-enter flex h-full flex-col gap-4 overflow-y-auto"
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <MetricSparkCard
          title="CPU Usage"
          value={
            typeof snapshot?.cpu_percent === "number"
              ? `${snapshot.cpu_percent}%`
              : "—"
          }
          history={cpuHistory}
          tooltip={
            typeof snapshot?.cpu_percent === "number"
              ? "psutil CPU utilization (last 30 samples)."
              : publicNote
          }
        />
        <MetricSparkCard
          title="RAM Usage"
          value={
            typeof snapshot?.ram_percent === "number"
              ? `${snapshot.ram_percent}%`
              : "—"
          }
          history={ramHistory}
          tooltip={
            typeof snapshot?.ram_percent === "number"
              ? "psutil memory usage (last 30 samples)."
              : publicNote
          }
        />
        <MetricSparkCard
          title="Disk Usage"
          value={
            typeof snapshot?.disk_percent === "number"
              ? `${snapshot.disk_percent}%`
              : "—"
          }
          history={diskHistory}
          tooltip={
            typeof snapshot?.disk_percent === "number"
              ? "System drive utilization (last 30 samples)."
              : publicNote
          }
        />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <SystemStatusCard
          label="Battery"
          value={batteryDisplay}
          tooltip={
            snapshot?.note
              ? snapshot.note
              : snapshot
                ? "Reported by psutil.sensors_battery()."
                : waitTip
          }
        />
        <ConnectedTimerCard
          connected={connected}
          browserOnline={browserOnline}
          connectedAt={connectedAt}
        />
        <SystemStatusCard
          label="Last Reply Time"
          value={replyLabel}
          tooltip={
            replyLabel === "—"
              ? "Measured in browser after a Zaara reply arrives."
              : "Time from message send to reply event."
          }
        />
      </div>
    </section>
  );
});
