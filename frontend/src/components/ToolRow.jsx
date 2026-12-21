import { memo, useCallback, useEffect, useRef, useState } from "react";
import { formatFullDateTime, formatShortTime } from "./formatTime";

const BADGE_PALETTE = [
  "border-red-600/35 bg-red-500/15 text-red-800 dark:border-red-400/35 dark:text-red-300",
  "border-amber-600/35 bg-amber-500/15 text-amber-800 dark:border-amber-400/35 dark:text-amber-300",
  "border-rose-600/35 bg-rose-500/15 text-rose-800 dark:border-rose-400/35 dark:text-rose-300",
  "border-emerald-600/35 bg-emerald-500/15 text-emerald-800 dark:border-emerald-400/35 dark:text-emerald-300",
  "border-orange-600/35 bg-orange-500/15 text-orange-800 dark:border-orange-400/35 dark:text-orange-300",
];

export function getToolBadgeClass(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return BADGE_PALETTE[hash % BADGE_PALETTE.length];
}

export const ToolRow = memo(function ToolRow({ entry, isNewest = false }) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard?.writeText(entry.result || "");
      setCopied(true);
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        setCopied(false);
        timerRef.current = null;
      }, 1500);
    } catch {
      setCopied(false);
    }
  }, [entry.result]);

  const handleToggleExpand = useCallback(() => {
    setExpanded((prev) => !prev);
  }, []);

  const displayResult = entry.result || "(empty)";

  return (
    <article
      className={`cmd-elevated rounded-xl border p-3 ${
        isNewest ? "tool-row-newest" : "tool-row-enter"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`inline-flex max-w-[70%] truncate rounded-md border px-2 py-0.5 font-mono text-xs font-semibold ${getToolBadgeClass(
            entry.name
          )}`}
        >
          {entry.name}
        </span>

        <div className="flex items-center gap-2">
          <span
            title={formatFullDateTime(entry.createdAt)}
            className="cmd-text-muted shrink-0 text-[11px]"
          >
            {formatShortTime(entry.createdAt)}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            aria-label={copied ? `Copied ${entry.name} result` : `Copy ${entry.name} result`}
            className="cmd-text-muted rounded-md px-2 py-0.5 text-[11px] font-medium transition hover:opacity-80"
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>

      <p
        className={`cmd-text-secondary mt-2 break-words font-sans text-xs leading-relaxed ${
          expanded ? "whitespace-pre-wrap" : "line-clamp-2"
        }`}
      >
        {displayResult}
      </p>

      <button
        type="button"
        onClick={handleToggleExpand}
        aria-expanded={expanded}
        className="cmd-text-muted mt-1.5 text-[11px] font-medium underline underline-offset-2 transition hover:opacity-85"
      >
        {expanded ? "Show less" : "Show more"}
      </button>
    </article>
  );
});
