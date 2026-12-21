import { memo, useMemo } from "react";
import { computeHealthAlerts } from "../lib/healthAlerts";

export const HealthAlerts = memo(function HealthAlerts({
  systemData,
  cpuHistory,
}) {
  const alerts = useMemo(
    () => computeHealthAlerts(systemData, cpuHistory),
    [systemData, cpuHistory],
  );

  return (
    <section
      aria-label="System health alerts"
      className="glass-card cmd-card border p-4"
    >
      <h2 className="cmd-text-primary text-xs font-semibold uppercase tracking-[0.16em]">
        Health Alerts
      </h2>

      {alerts.length === 0 ? (
        <p
          className="mt-3 rounded-xl border px-3 py-2 text-xs font-medium"
          style={{
            backgroundColor: "var(--status-connected-bg)",
            borderColor: "var(--status-connected-border)",
            color: "var(--status-connected-text)",
          }}
        >
          All clear
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {alerts.map((alert) => (
            <li
              key={alert.id}
              className="rounded-xl border px-3 py-2 text-xs font-medium"
              style={{
                backgroundColor: "var(--status-disconnected-bg)",
                borderColor: "var(--status-disconnected-border)",
                color: "var(--status-disconnected-text)",
              }}
            >
              {alert.message}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
});
