import { describe, expect, it } from "vitest";
import {
  STATE_VISUALS,
  getStateVisuals,
  resolveStageState,
} from "./stateVisuals";

describe("stateVisuals", () => {
  it("defines distinct visuals for each supported state", () => {
    expect(getStateVisuals("idle")).toMatchObject({
      state: "idle",
      label: "I'M LISTENING",
      showEqualizer: false,
      pulseDot: true,
    });
    expect(getStateVisuals("thinking")).toMatchObject({
      state: "thinking",
      label: "THINKING",
      showEqualizer: true,
      pulseDot: true,
    });
    expect(getStateVisuals("speaking")).toMatchObject({
      state: "speaking",
      label: "SPEAKING",
      showEqualizer: true,
      pulseDot: true,
    });
    expect(getStateVisuals("disconnected")).toMatchObject({
      state: "disconnected",
      label: "RECONNECTING",
      showEqualizer: false,
      pulseDot: true,
    });
    expect(getStateVisuals("offline")).toMatchObject({
      state: "offline",
      label: "OFFLINE",
      showEqualizer: false,
      pulseDot: false,
    });
    expect(Object.keys(STATE_VISUALS)).toEqual([
      "idle",
      "thinking",
      "speaking",
      "disconnected",
      "offline",
    ]);
  });

  it("resolves connected and disconnected stage states with idle fallback", () => {
    expect(resolveStageState("idle", false)).toBe("disconnected");
    expect(resolveStageState("thinking", false)).toBe("disconnected");
    expect(resolveStageState("offline", false)).toBe("offline");
    expect(resolveStageState("thinking", true)).toBe("thinking");
    expect(resolveStageState("speaking", true)).toBe("speaking");
    expect(resolveStageState("unknown-state", true)).toBe("idle");
    expect(getStateVisuals("unknown-state").state).toBe("idle");
  });
});
