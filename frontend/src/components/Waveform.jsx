import { memo } from "react";

const BAR_INDICES = Array.from({ length: 24 }, (_, idx) => idx);

/**
 * Decorative 24-bar audio waveform indicator.
 * Animates only when state is "listening" or "thinking"; renders flat baseline when idle.
 */
export const Waveform = memo(function Waveform({
  state = "idle",
  className = "",
}) {
  const isActive = state === "listening" || state === "thinking";

  return (
    <div
      aria-hidden="true"
      data-waveform-state={state}
      className={`flex items-center justify-center gap-2 ${className}`}
    >
      <div className="flex h-5 items-center gap-[3px]">
        {BAR_INDICES.map((idx) => (
          <span
            key={idx}
            className={
              isActive ? "waveform-bar waveform-bar--active" : "waveform-bar"
            }
            style={
              isActive
                ? { animationDelay: `${((idx % 8) * 0.09).toFixed(2)}s` }
                : undefined
            }
          />
        ))}
      </div>
      <span className="cmd-text-muted text-[9px] font-medium uppercase tracking-[0.14em] opacity-70">
        visual only
      </span>
    </div>
  );
});
