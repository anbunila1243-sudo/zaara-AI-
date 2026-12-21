import { memo, useCallback } from "react";

export const NavItem = memo(function NavItem({
  id,
  label,
  shortLabel,
  active,
  onSelect,
  Icon,
}) {
  const handleClick = useCallback(() => {
    onSelect?.(id);
  }, [onSelect, id]);

  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={handleClick}
      className="relative flex h-11 flex-col items-center justify-center gap-0.5 rounded-xl border px-1 transition min-[900px]:h-10 min-[900px]:w-10 min-[900px]:flex-row min-[900px]:px-0"
      style={{
        backgroundColor: active ? "var(--status-idle-bg)" : "transparent",
        borderColor: active ? "var(--accent-bright)" : "transparent",
        color: active ? "var(--accent-bright)" : "var(--text-muted)",
        boxShadow: active ? "0 0 14px var(--accent-ring)" : "none",
      }}
    >
      {active && (
        <span
          aria-hidden="true"
          className="absolute bottom-0 left-1.5 right-1.5 h-[3px] rounded-t-full min-[900px]:bottom-1.5 min-[900px]:left-0 min-[900px]:right-auto min-[900px]:top-1.5 min-[900px]:h-auto min-[900px]:w-[3px] min-[900px]:rounded-l-none min-[900px]:rounded-r-full"
          style={{ backgroundColor: "var(--accent-bright)" }}
        />
      )}
      <Icon />
      <span className="max-w-full truncate text-[9px] font-medium leading-none min-[900px]:hidden">
        {shortLabel || label}
      </span>
    </button>
  );
});
