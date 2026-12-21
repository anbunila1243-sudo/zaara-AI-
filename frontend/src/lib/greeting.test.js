import { describe, expect, it } from "vitest";
import { getGreeting } from "./greeting";

describe("getGreeting", () => {
  it("returns Good morning with user name for hours 5 through 11", () => {
    expect(getGreeting(5)).toBe("Good morning, Anbu!");
    expect(getGreeting(9, "Kavya")).toBe("Good morning, Kavya!");
    expect(getGreeting(11, "Anbu")).toBe("Good morning, Anbu!");
  });

  it("returns Good afternoon with user name for hours 12 through 16", () => {
    expect(getGreeting(12)).toBe("Good afternoon, Anbu!");
    expect(getGreeting(15, "Ravi")).toBe("Good afternoon, Ravi!");
  });

  it("returns Good evening with user name for hours 17 through 20", () => {
    expect(getGreeting(17)).toBe("Good evening, Anbu!");
    expect(getGreeting(20, "Nila")).toBe("Good evening, Nila!");
  });

  it("returns Good night with user name for hours 21 through 4", () => {
    expect(getGreeting(21)).toBe("Good night, Anbu!");
    expect(getGreeting(0, "Anbu")).toBe("Good night, Anbu!");
    expect(getGreeting(4, "Anbu")).toBe("Good night, Anbu!");
  });

  it("falls back cleanly for invalid input or blank name", () => {
    expect(getGreeting(new Date(2026, 0, 1, 10, 30), "Priya")).toBe(
      "Good morning, Priya!",
    );
    expect(getGreeting(Number.NaN, "")).toBe("Good day, Anbu!");
  });
});
