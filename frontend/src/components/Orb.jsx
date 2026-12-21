import { memo, useEffect, useId, useRef, useState } from "react";
import { getGreeting } from "../lib/greeting";
import { getStateVisuals, resolveStageState } from "../lib/stateVisuals";
import { MouseTrail } from "./MouseTrail";
import { ParticleField } from "./ParticleField";
import { Waveform } from "./Waveform";

const INFINITY_PATH =
  "M 0 0 C 38 -38, 96 -48, 96 0 C 96 48, 38 38, 0 0 C -38 -38, -96 -48, -96 0 C -96 48, -38 38, 0 0 Z";
const DOT_DURATIONS_SEC = { idle: 6, thinking: 2, speaking: 3 };

function isReducedMotion() {
  return (
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches)
  );
}

/** Center HUD stage with animated infinity lemniscate, particles, and waveform. */
export const Orb = memo(function Orb({
  status = "idle",
  connected,
  listening = false,
  userName = "Anbu",
}) {
  const stageState = resolveStageState(status, connected);
  const visual = getStateVisuals(stageState);
  const greeting = getGreeting(new Date(), userName);
  const gradId = useId();
  const glowId = useId();
  const stageRef = useRef(null);

  const [reducedMotion, setReducedMotion] = useState(isReducedMotion);
  const typewriterDoneRef = useRef(reducedMotion);
  const [revealedCount, setRevealedCount] = useState(() =>
    typewriterDoneRef.current ? greeting.length : 0,
  );
  const greetingRef = useRef(greeting);
  greetingRef.current = greeting;

  useEffect(() => {
    const query = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const onMotionChange = () => setReducedMotion(Boolean(query?.matches));
    query?.addEventListener?.("change", onMotionChange);
    if (typewriterDoneRef.current || isReducedMotion()) {
      typewriterDoneRef.current = true;
      setRevealedCount(greetingRef.current.length);
      return () => query?.removeEventListener?.("change", onMotionChange);
    }
    let index = 0;
    const intervalId = setInterval(() => {
      index += 1;
      const len = greetingRef.current.length;
      setRevealedCount(Math.min(index, len));
      if (index >= len) {
        typewriterDoneRef.current = true;
        clearInterval(intervalId);
      }
    }, 34);
    return () => {
      clearInterval(intervalId);
      query?.removeEventListener?.("change", onMotionChange);
    };
  }, []);

  useEffect(() => {
    if (typewriterDoneRef.current) setRevealedCount(greeting.length);
  }, [greeting]);

  const dotDuration = DOT_DURATIONS_SEC[stageState] ?? null;
  const showDots = dotDuration !== null && !reducedMotion;
  const waveformState = listening
    ? "listening"
    : stageState === "thinking"
      ? "thinking"
      : "idle";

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
      <span className="hud-corner hud-corner--tl" aria-hidden="true" />
      <span className="hud-corner hud-corner--tr" aria-hidden="true" />
      <span className="hud-corner hud-corner--bl" aria-hidden="true" />
      <span className="hud-corner hud-corner--br" aria-hidden="true" />

      <div className="relative z-10 mb-4 space-y-1">
        <p
          aria-label={greeting}
          className="cmd-text-primary min-h-[1.25rem] text-xs font-semibold uppercase tracking-[0.2em]"
        >
          {greeting.slice(0, revealedCount)}
        </p>
        <p className="cmd-text-muted text-xs">How can I help you today?</p>
      </div>

      <div className="jarvis-infinity-wrapper z-10" aria-hidden="true">
        <svg viewBox="-120 -60 240 120" className="h-full w-full overflow-visible">
          <defs>
            <linearGradient id={gradId} x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stopColor="var(--inf-stop-edge)" style={{ transition: "stop-color 400ms ease" }} />
              <stop offset="50%" stopColor="var(--inf-stop-mid)" style={{ transition: "stop-color 400ms ease" }} />
              <stop offset="100%" stopColor="var(--inf-stop-edge)" style={{ transition: "stop-color 400ms ease" }} />
            </linearGradient>
            <filter id={glowId} x="-80%" y="-80%" width="260%" height="260%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          <path d={INFINITY_PATH} fill="none" stroke="var(--inf-stop-mid)" strokeWidth="1.5" strokeDasharray="5 7" vectorEffect="non-scaling-stroke" opacity="0.28" className="jarvis-infinity-dashed" />
          <path d={INFINITY_PATH} fill="none" stroke={`url(#${gradId})`} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="jarvis-infinity-stroke" />
          {showDots && (
            <g key={dotDuration} filter={`url(#${glowId})`}>
              <circle r="4.5" fill="var(--inf-dot)">
                <animateMotion path={INFINITY_PATH} dur={`${dotDuration}s`} repeatCount="indefinite" />
              </circle>
              <circle r="4.5" fill="var(--inf-dot)">
                <animateMotion path={INFINITY_PATH} dur={`${dotDuration}s`} begin={`-${dotDuration / 2}s`} keyPoints="1;0" keyTimes="0;1" calcMode="linear" repeatCount="indefinite" />
              </circle>
            </g>
          )}
        </svg>
      </div>

      <div className="relative z-10 mt-5 flex flex-col items-center gap-2.5">
        <div
          role="status" aria-live="polite"
          className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em]"
          style={{ backgroundColor: visual.pillBg, borderColor: visual.pillBorder, color: visual.pillText }}
        >
          <span
            aria-hidden="true"
            className={`h-2 w-2 rounded-full ${visual.dotClass} ${visual.pulseDot ? "status-dot-pulse" : ""}`}
          />
          <span>{listening ? "LISTENING" : visual.label}</span>
        </div>
        <Waveform state={waveformState} />
      </div>
    </section>
  );
});
