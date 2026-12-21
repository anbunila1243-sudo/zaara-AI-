import { memo, useEffect, useId, useRef, useState } from "react";

const MAX_POINTS = 12;
const FADE_DURATION_MS = 400;
const SLOTS = Array.from({ length: MAX_POINTS }, (_, idx) => idx);

function isTrailDisabled() {
  if (typeof window === "undefined") {
    return true;
  }
  return Boolean(
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ||
      window.matchMedia?.("(pointer: coarse)")?.matches,
  );
}

/** Stage-scoped SVG circle pointer trail updated via refs and requestAnimationFrame. */
export const MouseTrail = memo(function MouseTrail({ stageRef }) {
  const gradId = useId();
  const pointsRef = useRef([]);
  const circlesRef = useRef([]);
  const [disabled, setDisabled] = useState(isTrailDisabled);

  useEffect(() => {
    const reducedQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const coarseQuery = window.matchMedia?.("(pointer: coarse)");
    const sync = () => setDisabled(isTrailDisabled());
    reducedQuery?.addEventListener?.("change", sync);
    coarseQuery?.addEventListener?.("change", sync);
    return () => {
      reducedQuery?.removeEventListener?.("change", sync);
      coarseQuery?.removeEventListener?.("change", sync);
    };
  }, []);

  useEffect(() => {
    const stageEl = stageRef?.current;
    const clearCircles = () => {
      pointsRef.current = [];
      for (let i = 0; i < MAX_POINTS; i += 1) {
        const el = circlesRef.current[i];
        if (el) {
          el.setAttribute("opacity", "0");
          el.setAttribute("r", "0");
        }
      }
    };

    if (disabled || !stageEl) {
      clearCircles();
      return undefined;
    }

    let rafId = null;

    const renderFrame = (now) => {
      const alive = pointsRef.current.filter(
        (pt) => now - pt.t < FADE_DURATION_MS,
      );
      pointsRef.current = alive;

      for (let i = 0; i < MAX_POINTS; i += 1) {
        const el = circlesRef.current[i];
        if (!el) continue;
        const pt = alive[alive.length - 1 - i];
        if (!pt) {
          el.setAttribute("opacity", "0");
          el.setAttribute("r", "0");
          continue;
        }
        const ageFade = Math.max(0, 1 - (now - pt.t) / FADE_DURATION_MS);
        const recency = 1 - i / MAX_POINTS;
        const radius = (5 * recency + 1.2) * (0.4 + 0.6 * ageFade);
        el.setAttribute("cx", pt.x.toFixed(1));
        el.setAttribute("cy", pt.y.toFixed(1));
        el.setAttribute("r", radius.toFixed(2));
        el.setAttribute("opacity", (0.85 * recency * ageFade).toFixed(3));
      }

      rafId = alive.length > 0 ? requestAnimationFrame(renderFrame) : null;
    };

    const handlePointerMove = (event) => {
      const rect = stageEl.getBoundingClientRect();
      const x = Math.min(Math.max(0, event.clientX - rect.left), rect.width);
      const y = Math.min(Math.max(0, event.clientY - rect.top), rect.height);
      pointsRef.current = [
        ...pointsRef.current,
        { x, y, t: performance.now() },
      ].slice(-MAX_POINTS);

      if (rafId === null) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    stageEl.addEventListener("pointermove", handlePointerMove, { passive: true });
    return () => {
      stageEl.removeEventListener("pointermove", handlePointerMove);
      if (rafId !== null) cancelAnimationFrame(rafId);
      clearCircles();
    };
  }, [disabled, stageRef]);

  return (
    <svg aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1] h-full w-full">
      <defs>
        <linearGradient id={gradId} gradientUnits="userSpaceOnUse" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ff3b3b" />
          <stop offset="50%" stopColor="#ff6b8b" />
          <stop offset="100%" stopColor="#ff3b3b" />
        </linearGradient>
      </defs>
      {SLOTS.map((slot) => (
        <circle
          key={slot}
          ref={(el) => { circlesRef.current[slot] = el; }}
          r="0"
          opacity="0"
          fill={`url(#${gradId})`}
        />
      ))}
    </svg>
  );
});
