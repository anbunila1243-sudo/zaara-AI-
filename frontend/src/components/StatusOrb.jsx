const STATE_CONFIG = {
  idle: {
    label: "Idle",
    description: "Ready for your message",
    badgeClass: "border-sky-500/30 bg-sky-500/10 text-sky-300",
    dotClass: "bg-sky-400",
  },
  thinking: {
    label: "Thinking",
    description: "Reasoning and calling tools...",
    badgeClass: "border-amber-500/35 bg-amber-500/10 text-amber-300",
    dotClass: "bg-amber-400",
  },
  speaking: {
    label: "Speaking",
    description: "Delivering response",
    badgeClass: "border-emerald-500/35 bg-emerald-500/10 text-emerald-300",
    dotClass: "bg-emerald-400",
  },
};

export function StatusOrb({ state = "idle", connected = false }) {
  const variant = STATE_CONFIG[state] ? state : "idle";
  const meta = STATE_CONFIG[variant];

  return (
    <section
      aria-label="Assistant status orb"
      className="flex h-full flex-col items-center justify-center rounded-2xl border border-slate-800/80 bg-slate-900/50 p-6 shadow-inner shadow-slate-950/60"
    >
      <div className="jarvis-orb-wrapper">
        <div className={`jarvis-orb-halo jarvis-orb-halo--${variant}`} />
        <div className={`jarvis-orb-ring jarvis-orb-ring--${variant}`} />
        <div
          role="status"
          aria-live="polite"
          className={`jarvis-orb jarvis-orb--${variant}`}
        />
      </div>

      <div className="mt-6 flex flex-col items-center gap-2 text-center">
        <span
          className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-semibold uppercase tracking-wider ${meta.badgeClass}`}
        >
          <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
          {meta.label}
        </span>
        <p className="text-sm text-slate-400">
          {connected ? meta.description : "Reconnecting to server..."}
        </p>
      </div>
    </section>
  );
}
