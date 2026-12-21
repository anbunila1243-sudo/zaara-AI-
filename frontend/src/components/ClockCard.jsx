import { memo, useEffect, useState } from "react";

function formatClockTime(date) {
  return date.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

function formatClockDate(date) {
  return date.toLocaleDateString([], {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Isolated digital clock and date component with its own interval so ticking
 * never re-renders chat or telemetry panels.
 */
export const ClockCard = memo(function ClockCard({ compact = false }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  if (compact) {
    return (
      <div
        aria-label="Live date and time"
        className="cmd-elevated hidden items-center gap-2 rounded-full border px-3 py-1 md:flex"
      >
        <span className="cmd-text-primary font-mono text-xs font-semibold">
          {formatClockTime(now)}
        </span>
        <span className="cmd-text-muted text-[11px]">·</span>
        <span className="cmd-text-muted text-[11px]">
          {formatClockDate(now)}
        </span>
      </div>
    );
  }

  return (
    <section
      aria-label="Date and time"
      className="glass-card cmd-card border p-4"
    >
      <h2 className="cmd-text-muted text-[11px] font-semibold uppercase tracking-[0.16em]">
        Date &amp; Time
      </h2>
      <p className="cmd-text-primary mt-1.5 font-mono text-2xl font-semibold tracking-tight">
        {formatClockTime(now)}
      </p>
      <p className="cmd-text-secondary mt-1 text-xs">
        {formatClockDate(now)}
      </p>
    </section>
  );
});
