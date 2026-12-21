import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Sidebar } from "./Sidebar";

function SidebarHarness() {
  const [activeView, setActiveView] = useState("home");
  return (
    <div>
      <Sidebar activeView={activeView} onSelectView={setActiveView} />
      <div data-testid="active-view">{activeView}</div>
    </div>
  );
}

describe("Sidebar", () => {
  it("renders all eight navigation items in order and handles selection", () => {
    const onSelectView = vi.fn();
    render(<Sidebar activeView="home" onSelectView={onSelectView} />);

    const buttons = screen.getAllByRole("button");
    expect(buttons.map((b) => b.getAttribute("aria-label"))).toEqual([
      "Home",
      "AI Assistant",
      "System Control",
      "Productivity",
      "Information",
      "Multimedia",
      "Security",
      "Settings",
    ]);

    expect(screen.getByRole("button", { name: "Home" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    fireEvent.click(screen.getByRole("button", { name: "Multimedia" }));
    expect(onSelectView).toHaveBeenCalledWith("multimedia");
  });

  it("clicking Multimedia switches the active view", () => {
    render(<SidebarHarness />);
    expect(screen.getByTestId("active-view")).toHaveTextContent("home");

    fireEvent.click(screen.getByRole("button", { name: "Multimedia" }));
    expect(screen.getByTestId("active-view")).toHaveTextContent("multimedia");
    expect(screen.getByRole("button", { name: "Multimedia" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});
