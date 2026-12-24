import { memo, useEffect, useId, useRef, useState } from "react";
import { getGreeting } from "../lib/greeting";
import { getStateVisuals, resolveStageState } from "../lib/stateVisuals";
import { MouseTrail } from "./MouseTrail";
import { ParticleField } from "./ParticleField";
import { Waveform } from "./Waveform";

const ORBIT_SPARK_PATH = "M 90 0 A 90 32 0 1 0 -90 0 A 90 32 0 1 0 90 0 Z";
const SPARK_DURATIONS_SEC = { idle: 4, thinking: 2, speaking: 3 };
const ORBIT_ANGLES = [0, 60, -60];
const STRANDS = [
  [-3, -3, 0.6, 0.35], [-1.6, -1.4, 0.85, 0.55], [-0.4, 0.5, 1.15, 0.8],
  [0.6, -0.5, 1.2, 0.78], [1.8, 1.6, 0.8, 0.52], [3, 3, 0.65, 0.38],
];
const HUD_CORNERS = ["tl", "tr", "bl", "br"];

const getReducedMotion = () =>
  typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);

/** Center HUD stage with animated atom orbits, core bloom, particles, and waveform. */
export const Orb = memo(function Orb({
  status = "idle",
  connected,
  listening = false,
  userName = "Anbu",
}) {
  const stageState = resolveStageState(status, connected);
  const visual = getStateVisuals(stageState);
  const greeting = getGreeting(new Date(), userName);
  const uid = useId();
  const stageRef = useRef(null);

  const [reducedMotion, setReducedMotion] = useState(getReducedMotion);
  const typewriterDoneRef = useRef(reducedMotion);
  const [revealedCount, setRevealedCount] = useState(() => (typewriterDoneRef.current ? greeting.length : 0));
  const greetingRef = useRef(greeting);
  greetingRef.current = greeting;

  useEffect(() => {
    const query = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const onMotionChange = () => setReducedMotion(Boolean(query?.matches));
    query?.addEventListener?.("change", onMotionChange);
    if (typewriterDoneRef.current || getReducedMotion()) {
      typewriterDoneRef.current = true;
      setRevealedCount(greetingRef.current.length);
      return () => query?.removeEventListener?.("change", onMotionChange);
    }
    let index = 0;
    const intervalId = setInterval(() => {
      index += 1;
      const len = greetingRef.current.length;
      setRevealedCount(Math.min(index, len));
      if (index >= len) { typewriterDoneRef.current = true; clearInterval(intervalId); }
    }, 34);
    return () => { clearInterval(intervalId); query?.removeEventListener?.("change", onMotionChange); };
  }, []);

  useEffect(() => {
    if (typewriterDoneRef.current) setRevealedCount(greeting.length);
  }, [greeting]);

  const sparkDuration = SPARK_DURATIONS_SEC[stageState] ?? null;
  const showSpark = sparkDuration !== null && !reducedMotion;
  const waveformState = listening ? "listening" : stageState === "thinking" ? "thinking" : "idle";

  return (
    <section
      ref={stageRef}
      aria-label="Zaara HUD stage"
      data-state={stageState}
      className="orb-stage glass-card cmd-card flex h-full flex-col items-center justify-center border px-5 py-6 text-center"
    >
      <div className="orb-stage-vignette" aria-hidden="true" />
      <ParticleField />
      <MouseTrail stageRef={stageRef} />
      {HUD_CORNERS.map((pos) => (
        <span key={pos} className={`hud-corner hud-corner--${pos}`} aria-hidden="true" />
      ))}

      <div className="relative z-10 mb-4 space-y-1">
        <p aria-label={greeting} className="cmd-text-primary min-h-[1.25rem] text-xs font-semibold uppercase tracking-[0.2em]">
          {greeting.slice(0, revealedCount)}
        </p>
        <p className="cmd-text-muted text-xs">How can I help you today?</p>
      </div>

      <div className="jarvis-atom-wrapper z-10" aria-hidden="true">
        <svg viewBox="-100 -100 200 200" aria-hidden="true" className="h-full w-full overflow-visible">
          <defs>
            <radialGradient id={`${uid}-core`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--atom-core-center)" className="jarvis-atom-stop" />
              <stop offset="55%" stopColor="var(--atom-core-mid)" stopOpacity="0.92" className="jarvis-atom-stop" />
              <stop offset="100%" stopColor="var(--atom-core-mid)" stopOpacity="0" className="jarvis-atom-stop" />
            </radialGradient>
            <linearGradient id={`${uid}-orbit`} x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stopColor="var(--atom-c1)" className="jarvis-atom-stop" />
              <stop offset="50%" stopColor="var(--atom-c2)" className="jarvis-atom-stop" />
              <stop offset="100%" stopColor="var(--atom-c3)" className="jarvis-atom-stop" />
            </linearGradient>
            <filter id={`${uid}-cb`} x="-120%" y="-120%" width="340%" height="340%"><feGaussianBlur stdDeviation="6" /></filter>
            <filter id={`${uid}-og`} x="-35%" y="-35%" width="170%" height="170%">
              <feGaussianBlur stdDeviation="1.5" result="blur" />
              <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>

          <g className="jarvis-atom-orbits" filter={`url(#${uid}-og)`} style={{ opacity: "var(--atom-filter-opacity)" }}>
            {ORBIT_ANGLES.map((angle, idx) => (
              <g key={angle} transform={`rotate(${angle})`}>
                <g className={`jarvis-atom-orbit jarvis-atom-orbit--${idx + 1}`}>
                  {STRANDS.map(([drx, dry, width, opacity]) => (
                    <g key={`${drx}:${dry}`}>
                      <ellipse cx="0" cy="0" rx={90 + drx} ry={32 + dry} fill="none" stroke="#1e1b4b" strokeWidth={width + 0.8} opacity="var(--atom-outline-opacity)" />
                      <ellipse cx="0" cy="0" rx={90 + drx} ry={32 + dry} fill="none" stroke={`url(#${uid}-orbit)`} strokeWidth={width} opacity={opacity} className="jarvis-atom-strand" />
                    </g>
                  ))}
                  {showSpark && idx === 0 && (
                    <circle key={sparkDuration} r="2.6" fill="var(--atom-spark)" filter={`url(#${uid}-og)`}>
                      <animateMotion path={ORBIT_SPARK_PATH} dur={`${sparkDuration}s`} repeatCount="indefinite" />
                    </circle>
                  )}
                </g>
              </g>
            ))}
          </g>

          <g className="jarvis-atom-core">
            <circle cx="0" cy="0" r="24" fill="var(--atom-core-mid)" filter={`url(#${uid}-cb)`} className="jarvis-atom-core-glow" />
            <circle cx="0" cy="0" r="8" fill={`url(#${uid}-core)`} />
          </g>
        </svg>
      </div>

      <div className="relative z-10 mt-5 flex flex-col items-center gap-2.5">
        <div role="status" aria-live="polite" className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ backgroundColor: visual.pillBg, borderColor: visual.pillBorder, color: visual.pillText }}>
          <span aria-hidden="true" className={`h-2 w-2 rounded-full ${visual.dotClass} ${visual.pulseDot ? "status-dot-pulse" : ""}`} />
          <span>{listening ? "LISTENING" : visual.label}</span>
        </div>
        <Waveform state={waveformState} />
      </div>
    </section>
  );
});
