import { memo } from "react";
import { HealthAlerts } from "../components/HealthAlerts";

export const SecurityView = memo(function SecurityView({
  telemetry,
  allowedApps = [],
  allowedUrls = {},
}) {
  return (
    <div className="panel-switch-enter grid h-full grid-cols-1 gap-4 overflow-y-auto lg:grid-cols-2">
      <HealthAlerts
        systemData={telemetry.snapshot}
        cpuHistory={telemetry.cpuHistory}
      />

      <section
        aria-label="Privacy policy note"
        className="glass-card cmd-card border p-4"
      >
        <h2 className="cmd-text-primary text-xs font-semibold uppercase tracking-[0.16em]">
          Privacy &amp; Safety
        </h2>
        <p className="cmd-text-secondary mt-3 text-xs leading-relaxed">
          Everything runs on this computer. Nothing is sent to a third party except the AI model queries.
        </p>
      </section>

      <section
        aria-label="Allowed applications"
        className="glass-card cmd-card border p-4"
      >
        <h2 className="cmd-text-primary text-xs font-semibold uppercase tracking-[0.16em]">
          Allowed Apps (Read-Only)
        </h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {allowedApps.map((app) => (
            <li
              key={app}
              className="cmd-elevated cmd-text-secondary rounded-lg border px-2.5 py-1 font-mono text-xs"
            >
              {app}
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-label="Allowed websites"
        className="glass-card cmd-card border p-4"
      >
        <h2 className="cmd-text-primary text-xs font-semibold uppercase tracking-[0.16em]">
          Allowed Websites (Read-Only)
        </h2>
        <ul className="mt-3 space-y-1.5 text-xs">
          {Object.entries(allowedUrls).map(([target, url]) => (
            <li
              key={target}
              className="cmd-elevated flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5"
            >
              <span className="cmd-text-primary font-mono font-medium">
                {target}
              </span>
              <span className="cmd-text-muted truncate">{url}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
});
