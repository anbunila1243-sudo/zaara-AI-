import { describe, expect, it } from "vitest";
import { formatLastReply } from "./formatLastReply";

describe("formatLastReply", () => {
  it("returns em dash when no value or invalid value is provided", () => {
    expect(formatLastReply(null)).toBe("—");
    expect(formatLastReply(undefined)).toBe("—");
    expect(formatLastReply(Number.NaN)).toBe("—");
    expect(formatLastReply(-1)).toBe("—");
  });

  it("formats sub-second replies in ms and longer replies in seconds", () => {
    expect(formatLastReply(0)).toBe("0ms");
    expect(formatLastReply(420)).toBe("420ms");
    expect(formatLastReply(1800)).toBe("1.8s");
    expect(formatLastReply(2340)).toBe("2.3s");
  });
});
