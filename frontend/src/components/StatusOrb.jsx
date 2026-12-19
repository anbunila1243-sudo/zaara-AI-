const ORB_META = {
  idle: {
    label: "I'm listening",
    bgVar: "var(--status-idle-bg)",
    borderVar: "var(--status-idle-border)",
    textVar: "var(--status-idle-text)",
    dotClass: "bg-red-400",
  },
  thinking: {
    label: "Thinking...",
    bgVar: "var(--status-thinking-bg)",
    borderVar: "var(--status-thinking-border)",
    textVar: "var(--status-thinking-text)",
    dotClass: "bg-red-500",
  },
  speaking: {
    label: "Speaking...",
    bgVar: "var(--status-connected-bg)",
    borderVar: "var(--status-connected-border)",
    textVar: "var(--status-connected-text)",
    dotClass: "bg-emerald-400",
  },
  disconnected: {
    label: "Reconnecting...",
    bgVar: "var(--status-disconnected-bg)",
    borderVar: "var(--status-disconnected-border)",
    textVar: "var(--status-disconnected-text)",
    dotClass: "bg-zinc-400",
  },
};

function getGreeting(hour = new Date().getHours()) {
  if (hour >= 5 && hour < 12) {
    return "Good morning";
  }
  if (hour >= 12 && hour < 17) {
    return "Good afternoon";
  }
  if (hour >= 17 && hour < 21) {
    return "Good evening";
  }
  return "Good night";
}

export function StatusOrb({ status = "idle", connected = false }) {
  const orbState = !connected
    ? "disconnected"
    : ORB_META[status]
      ? status
      : "idle";
  const meta = ORB_META[orbState];
  const greeting = getGreeting();

  return (
    <section
      aria-label="Assistant status orb"
      className="flex h-full min-h-[19rem] flex-col items-center justify-center rounded-2xl p-6"
    >
      <div
        className="jarvis-orb-wrapper"
        data-state={orbState}
        aria-hidden="true"
      >
        <div className="jarvis-orb-halo" />
        <div className="jarvis-orb-ring jarvis-orb-ring--3" />
        <div className="jarvis-orb-ring jarvis-orb-ring--2" />
        <div className="jarvis-orb-ring jarvis-orb-ring--1" />
        <div className="jarvis-orb" />
      </div>

      <p className="cmd-text-secondary mt-5 text-sm font-medium tracking-wide">
        {greeting}
      </p>

      <div
        role="status"
        aria-live="polite"
        className="mt-2.5 flex flex-col items-center gap-3 text-center"
      >
        <span
          className="inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.12em]"
          style={{
            backgroundColor: meta.bgVar,
            borderColor: meta.borderVar,
            color: meta.textVar,
          }}
        >
          <span
            aria-hidden="true"
            className={`h-2 w-2 rounded-full ${meta.dotClass}`}
          />
          {meta.label}
        </span>

        {orbState === "thinking" && (
          <div
            aria-hidden="true"
            className="flex h-4 items-center justify-center gap-1"
          >
            <span className="waveform-bar" />
            <span className="waveform-bar waveform-bar--2" />
            <span className="waveform-bar waveform-bar--3" />
            <span className="waveform-bar waveform-bar--4" />
            <span className="waveform-bar waveform-bar--5" />
          </div>
        )}
      </div>
    </section>
  );
}
