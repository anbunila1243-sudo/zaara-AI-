import { memo, useMemo } from "react";

const SVG_WIDTH = 160;
const SVG_HEIGHT = 36;
const MAX_POINTS = 30;

/**
 * Custom inline SVG sparkline capped at 30 points (no chart library).
 */
export const Sparkline = memo(function Sparkline({
  values = [],
  maxPoints = MAX_POINTS,
  stroke = "var(--accent-bright)",
  label = "Metric trend",
}) {
  const capped = useMemo(
    () => (Array.isArray(values) ? values.slice(-maxPoints) : []),
    [values, maxPoints],
  );

  const points = useMemo(() => {
    if (capped.length === 0) {
      return "";
    }
    const maxVal = Math.max(100, ...capped);
    const minVal = Math.min(0, ...capped);
    const range = maxVal - minVal || 1;
    const stepX =
      capped.length === 1 ? SVG_WIDTH : SVG_WIDTH / (capped.length - 1);

    return capped
      .map((val, idx) => {
        const x = capped.length === 1 ? SVG_WIDTH / 2 : idx * stepX;
        const normalized = (Number(val) - minVal) / range;
        const y = SVG_HEIGHT - 4 - normalized * (SVG_HEIGHT - 8);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }, [capped]);

  return (
    <svg
      viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
      className="mt-2 h-9 w-full overflow-visible"
      role="img"
      aria-label={label}
    >
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
});
