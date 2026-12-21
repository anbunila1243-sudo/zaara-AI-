import { describe, expect, it } from "vitest";
import { computeHealthAlerts } from "./healthAlerts";

describe("computeHealthAlerts", () => {
  it("returns empty array when all telemetry values are healthy", () => {
    const alerts = computeHealthAlerts(
      {
        cpu_percent: 40,
        ram_percent: 65,
        disk_percent: 70,
        battery: { percent: 55, charging: false },
      },
      [35, 38, 40],
    );
    expect(alerts).toEqual([]);
  });

  it("flags low battery when under 20% and not charging, but ignores when charging", () => {
    const lowDischarging = computeHealthAlerts({
      ram_percent: 50,
      disk_percent: 50,
      battery: { percent: 15, charging: false },
    });
    expect(lowDischarging.map((a) => a.id)).toEqual(["battery-low"]);

    const lowCharging = computeHealthAlerts({
      ram_percent: 50,
      disk_percent: 50,
      battery: { percent: 15, charging: true },
    });
    expect(lowCharging).toEqual([]);
  });

  it("flags RAM > 90%, disk > 90%, and CPU > 90% only for 3 consecutive samples", () => {
    const notSustained = computeHealthAlerts(
      { ram_percent: 92, disk_percent: 95, battery: null },
      [50, 95, 96],
    );
    expect(notSustained.map((a) => a.id)).toEqual(["ram-high", "disk-high"]);

    const sustained = computeHealthAlerts(
      { ram_percent: 92, disk_percent: 95, battery: null },
      [91, 95, 99],
    );
    expect(sustained.map((a) => a.id)).toEqual([
      "ram-high",
      "disk-high",
      "cpu-sustained",
    ]);
  });
});
