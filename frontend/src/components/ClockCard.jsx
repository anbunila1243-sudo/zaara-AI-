import { useEffect, useState } from "react";

function formatClockTime(date) {
  return date.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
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

export function ClockCard() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => {
      clearInterval(timer);
    };
  }, []);

  return (
    <section
      aria-label="System clock"
      className="cmd-card shrink-0 border px-4 py-3.5"
    >
      <h2 className="cmd-text-muted text-[11px] font-semibold uppercase tracking-[0.16em]">
        System Clock
      </h2>
      <p className="cmd-text-primary mt-1 font-mono text-2xl font-semibold tracking-tight">
        {formatClockTime(now)}
      </p>
      <p className="cmd-text-muted mt-0.5 text-xs">{formatClockDate(now)}</p>
    </section>
  );
}
