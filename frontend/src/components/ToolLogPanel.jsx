import { memo, useCallback, useDeferredValue, useMemo, useState } from "react";
import { ToolRow, getToolBadgeClass } from "./ToolRow";

const ToolFilterChip = memo(function ToolFilterChip({
  name,
  count,
  isActive,
  onToggle,
}) {
  const handleClick = useCallback(() => {
    onToggle(name);
  }, [onToggle, name]);

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={isActive}
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[11px] font-medium transition ${getToolBadgeClass(
        name,
      )} ${isActive ? "ring-2 ring-red-500/75" : "opacity-85 hover:opacity-100"}`}
    >
      <span>{name}</span>
      <span>{count}</span>
    </button>
  );
});

export const ToolLogPanel = memo(function ToolLogPanel({
  toolCalls,
  highlighted = false,
}) {
  const [selectedTool, setSelectedTool] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const deferredQuery = useDeferredValue(searchQuery);

  const toolCounts = useMemo(() => {
    const counts = new Map();
    for (const entry of toolCalls) {
      counts.set(entry.name, (counts.get(entry.name) || 0) + 1);
    }
    return Array.from(counts.entries());
  }, [toolCalls]);

  const activeTool = useMemo(
    () =>
      selectedTool && toolCounts.some(([name]) => name === selectedTool)
        ? selectedTool
        : null,
    [selectedTool, toolCounts],
  );

  const filteredCalls = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    const reversed = [...toolCalls].reverse();
    return reversed.filter((entry) => {
      if (activeTool && entry.name !== activeTool) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.result.toLowerCase().includes(q)
      );
    });
  }, [toolCalls, activeTool, deferredQuery]);

  const toggleToolFilter = useCallback((name) => {
    setSelectedTool((prev) => (prev === name ? null : name));
  }, []);

  const handleSearchChange = useCallback((event) => {
    setSearchQuery(event.target.value);
  }, []);

  return (
    <section
      aria-label="Tool activity"
      className={`glass-card cmd-card flex min-h-[15rem] flex-1 flex-col border ${
        highlighted ? "ring-1 ring-red-500/60" : ""
      }`}
    >
      <header
        className="space-y-2 border-b px-4 py-3"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="cmd-text-primary text-xs font-semibold uppercase tracking-[0.16em]">
            Tool Activity
          </h2>
          <span className="cmd-elevated cmd-text-secondary rounded-md border px-2 py-0.5 text-xs font-medium">
            {toolCalls.length}
          </span>
        </div>

        {toolCounts.length > 0 && (
          <div
            className="flex flex-wrap gap-1.5"
            role="group"
            aria-label="Filter by tool"
          >
            {toolCounts.map(([name, count]) => (
              <ToolFilterChip
                key={name}
                name={name}
                count={count}
                isActive={activeTool === name}
                onToggle={toggleToolFilter}
              />
            ))}
          </div>
        )}

        <input
          type="search"
          value={searchQuery}
          onChange={handleSearchChange}
          placeholder="Filter tools or results..."
          aria-label="Search tool calls"
          className="cmd-elevated cmd-text-primary w-full rounded-lg border px-3 py-1.5 text-xs placeholder:text-zinc-500"
        />
      </header>

      <div
        tabIndex={0}
        aria-label="Tool-call entries"
        className="flex-1 space-y-2 overflow-y-auto p-4 font-sans"
      >
        {toolCalls.length === 0 ? (
          <div className="cmd-text-muted flex h-full items-center justify-center text-center text-sm">
            Tool calls and results will appear here.
          </div>
        ) : filteredCalls.length === 0 ? (
          <div className="cmd-text-muted flex h-full items-center justify-center text-center text-sm">
            No matching tool calls.
          </div>
        ) : (
          filteredCalls.map((entry, index) => (
            <ToolRow key={entry.id} entry={entry} isNewest={index === 0} />
          ))
        )}
      </div>
    </section>
  );
});
