import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Waveform } from "./Waveform";

describe("Waveform", () => {
  it("renders aria-hidden visual-only label and 24 bars with no animation class when idle", () => {
    const { container } = render(<Waveform state="idle" />);
    const root = container.firstElementChild;

    expect(root).toHaveAttribute("aria-hidden", "true");
    expect(root?.textContent).toMatch(/visual only/i);

    const bars = container.querySelectorAll(".waveform-bar");
    expect(bars).toHaveLength(24);
    expect(container.querySelectorAll(".waveform-bar--active")).toHaveLength(0);
  });

  it("adds animation class to all 24 bars when listening or thinking", () => {
    const { container, rerender } = render(<Waveform state="thinking" />);
    expect(container.querySelectorAll(".waveform-bar--active")).toHaveLength(
      24,
    );

    rerender(<Waveform state="listening" />);
    expect(container.querySelectorAll(".waveform-bar--active")).toHaveLength(
      24,
    );

    rerender(<Waveform state="disconnected" />);
    expect(container.querySelectorAll(".waveform-bar--active")).toHaveLength(0);
  });
});
