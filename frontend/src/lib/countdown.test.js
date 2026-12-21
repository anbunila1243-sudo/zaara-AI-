import { describe, expect, it } from "vitest";
import { getCountdownStatus } from "./countdown";

describe("getCountdownStatus", () => {
  it("returns days left for future dates", () => {
    const now = new Date(2026, 11, 20);
    expect(getCountdownStatus("2027-01-01", now)).toEqual({
      status: "future",
      days: 12,
      label: "12 days left",
    });
    expect(getCountdownStatus("2026-12-21", now)).toEqual({
      status: "future",
      days: 1,
      label: "1 day left",
    });
  });

  it("returns Today when target date matches today", () => {
    const now = new Date(2026, 11, 20);
    expect(getCountdownStatus("2026-12-20", now)).toEqual({
      status: "today",
      days: 0,
      label: "Today",
    });
  });

  it("returns Passed for past dates and em dash for invalid dates", () => {
    const now = new Date(2026, 11, 20);
    expect(getCountdownStatus("2026-12-10", now)).toEqual({
      status: "passed",
      days: -10,
      label: "Passed",
    });
    expect(getCountdownStatus("not-a-date", now)).toEqual({
      status: "invalid",
      days: null,
      label: "—",
    });
  });
});
