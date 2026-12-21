import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Sparkline } from "./Sparkline";

describe("Sparkline", () => {
  it("renders an svg polyline capped at 30 points maximum", () => {
    const fortyValues = Array.from({ length: 40 }, (_, i) => i * 2);
    const { container } = render(
      <Sparkline values={fortyValues} label="CPU history" />,
    );

    const svg = screen.getByRole("img", { name: "CPU history" });
    expect(svg.tagName.toLowerCase()).toBe("svg");

    const polyline = container.querySelector("polyline");
    const pointPairs = polyline?.getAttribute("points")?.trim().split(/\s+/) || [];
    expect(pointPairs).toHaveLength(30);
  });
});
