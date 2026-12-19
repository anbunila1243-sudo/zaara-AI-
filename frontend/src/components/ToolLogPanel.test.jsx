import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ToolLogPanel } from "./ToolLogPanel";

const SAMPLE_TOOLS = [
  {
    id: "t1",
    name: "get_weather",
    result: "Chennai: 31C, partly cloudy",
    createdAt: Date.now() - 2000,
  },
  {
    id: "t2",
    name: "calculate",
    result: "42",
    createdAt: Date.now() - 1000,
  },
  {
    id: "t3",
    name: "get_weather",
    result: "Madurai: 34C, clear sky",
    createdAt: Date.now(),
  },
];

describe("ToolLogPanel", () => {
  it("filters by clicking tool chips and clears filter on second click", () => {
    render(<ToolLogPanel toolCalls={SAMPLE_TOOLS} />);

    expect(screen.getByText("Chennai: 31C, partly cloudy")).toBeInTheDocument();
    expect(screen.getByText("42")).toBeInTheDocument();

    const weatherChip = screen.getByRole("button", { name: /get_weather\s*2/i });
    fireEvent.click(weatherChip);

    expect(screen.getByText("Chennai: 31C, partly cloudy")).toBeInTheDocument();
    expect(screen.getByText("Madurai: 34C, clear sky")).toBeInTheDocument();
    expect(screen.queryByText("42")).not.toBeInTheDocument();

    // Clicking active chip again clears the filter.
    fireEvent.click(weatherChip);
    expect(screen.getByText("42")).toBeInTheDocument();
  });

  it("filters rows via the search box by tool name or result text", () => {
    render(<ToolLogPanel toolCalls={SAMPLE_TOOLS} />);

    const searchInput = screen.getByRole("searchbox", {
      name: "Search tool calls",
    });

    fireEvent.change(searchInput, { target: { value: "Madurai" } });
    expect(screen.getByText("Madurai: 34C, clear sky")).toBeInTheDocument();
    expect(
      screen.queryByText("Chennai: 31C, partly cloudy")
    ).not.toBeInTheDocument();
    expect(screen.queryByText("42")).not.toBeInTheDocument();
  });
});
