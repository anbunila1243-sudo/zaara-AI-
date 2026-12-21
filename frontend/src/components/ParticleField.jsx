import { memo, useEffect, useRef } from "react";

const GRAIN_COUNT = 80;
const PALETTE = ["#5a3a3a", "#7a4a44", "#3d2a2a", "#9a5c55"];

function makePolygonVertices(sides, radius) {
  const step = (Math.PI * 2) / sides;
  return Array.from({ length: sides }, (_, idx) => {
    const angle = idx * step + (Math.random() - 0.5) * step * 0.45;
    const r = radius * (0.65 + Math.random() * 0.55);
    return { x: Math.cos(angle) * r, y: Math.sin(angle) * r };
  });
}

function createGrains(width, height) {
  return Array.from({ length: GRAIN_COUNT }, (_, idx) => {
    const isSandSpeck = idx % 5 === 0;
    const radius = isSandSpeck ? 1 : 1.5 + Math.random() * 2.5;
    const sides = 3 + Math.floor(Math.random() * 4);
    return {
      isSandSpeck,
      x: Math.random() * width,
      y: Math.random() * height,
      vy: 0.1 + Math.random() * 0.3,
      vx: (Math.random() - 0.5) * 0.12,
      swayAmp: 0.08 + Math.random() * 0.14,
      swayFreq: 0.015 + Math.random() * 0.02,
      swayPhase: Math.random() * Math.PI * 2,
      angle: Math.random() * Math.PI * 2,
      rotSpeed: isSandSpeck ? 0 : (Math.random() - 0.5) * 0.02,
      alpha: 0.3 + Math.random() * 0.4,
      color: PALETTE[idx % PALETTE.length],
      radius,
      vertices: isSandSpeck ? null : makePolygonVertices(sides, radius),
    };
  });
}

function drawGrain(ctx, g, width, height) {
  const dx = (g.x - width * 0.5) / (width * 0.44 || 1);
  const dy = (g.y - height * 0.5) / (height * 0.4 || 1);
  const centerFade = 0.25 + 0.75 * Math.min(1, Math.hypot(dx, dy));

  ctx.save();
  ctx.globalAlpha = g.alpha * centerFade;
  ctx.fillStyle = g.color;
  ctx.translate(g.x, g.y);
  if (g.isSandSpeck) {
    ctx.beginPath();
    ctx.arc(0, 0, g.radius * 0.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.rotate(g.angle);
    ctx.beginPath();
    g.vertices.forEach((pt, idx) =>
      idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y),
    );
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Background canvas scattering slow-settling irregular rock and sand grains. */
export const ParticleField = memo(function ParticleField() {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext?.("2d");
    if (!canvas || !ctx) return undefined;
    const observeTarget = canvas.parentElement || canvas;
    let width = observeTarget.clientWidth || 360;
    let height = observeTarget.clientHeight || 360;
    const syncSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = observeTarget.clientWidth || canvas.clientWidth || 360;
      height = observeTarget.clientHeight || canvas.clientHeight || 360;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    syncSize();
    const grains = createGrains(width, height);
    const motionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let rafId = null;

    const drawFrame = () => {
      ctx.clearRect(0, 0, width, height);
      for (const g of grains) drawGrain(ctx, g, width, height);
      ctx.globalAlpha = 1;
    };

    const stopLoop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const step = () => {
      if (document.hidden || motionQuery?.matches) {
        stopLoop();
        return;
      }
      for (const g of grains) {
        g.swayPhase += g.swayFreq;
        g.x += g.vx + Math.sin(g.swayPhase) * g.swayAmp;
        g.y += g.vy;
        g.angle += g.rotSpeed;
        if (g.y > height + 6) {
          g.y = -4;
          g.x = Math.random() * width;
        } else if (g.x < -6) g.x = width + 4;
        else if (g.x > width + 6) g.x = -4;
      }
      drawFrame();
      rafId = requestAnimationFrame(step);
    };

    const syncPlayback = () => {
      if (motionQuery?.matches) { stopLoop(); drawFrame(); return; }
      if (document.hidden) { stopLoop(); return; }
      if (rafId === null) { drawFrame(); rafId = requestAnimationFrame(step); }
    };

    syncPlayback();
    const resizeObserver = typeof ResizeObserver === "function"
      ? new ResizeObserver(() => { syncSize(); drawFrame(); })
      : null;
    resizeObserver?.observe(observeTarget);
    document.addEventListener("visibilitychange", syncPlayback);
    motionQuery?.addEventListener?.("change", syncPlayback);

    return () => {
      stopLoop();
      resizeObserver?.disconnect();
      document.removeEventListener("visibilitychange", syncPlayback);
      motionQuery?.removeEventListener?.("change", syncPlayback);
    };
  }, []);
  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 h-full w-full"
    />
  );
});
