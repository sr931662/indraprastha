import { describe, expect, it } from "vitest";
import { feet, formatArea, formatDate, formatINR, initials, pad2, relativeDate } from "./format";

describe("formatINR", () => {
  it("uses crore and lakh shorthand", () => {
    expect(formatINR(48500000)).toBe("₹4.85 Cr");
    expect(formatINR(1250000)).toBe("₹12.5 L");
    expect(formatINR(46000)).toBe("₹46,000");
  });

  it("trims trailing zeros", () => {
    expect(formatINR(10000000)).toBe("₹1 Cr");
    expect(formatINR(100000)).toBe("₹1 L");
  });
});

describe("feet", () => {
  it("renders feet and inches the way a drawing annotates them", () => {
    expect(feet(14)).toBe("14'");
    expect(feet(14.5)).toBe("14'-6\"");
  });

  it("rolls 12 inches up into the next foot", () => {
    expect(feet(13.999)).toBe("14'");
  });
});

describe("dates", () => {
  it("formats an ISO date", () => {
    expect(formatDate("2026-08-18")).toBe("18 Aug 2026");
  });

  it("describes recency", () => {
    const now = new Date("2026-09-11T00:00:00").getTime();
    expect(relativeDate("2026-09-11", now)).toBe("Today");
    expect(relativeDate("2026-09-10", now)).toBe("Yesterday");
    expect(relativeDate("2026-09-01", now)).toBe("10 days ago");
    expect(relativeDate("2026-06-11", now)).toBe("3 months ago");
    expect(relativeDate("2024-09-11", now)).toBe("2 years ago");
  });

  it("passes through an unparseable value", () => {
    expect(formatDate("not-a-date")).toBe("not-a-date");
  });
});

describe("misc", () => {
  it("derives initials, ignoring honorifics", () => {
    expect(initials("Ar. Rohan Mehta")).toBe("RM");
    expect(initials("Er. Kavita Iyer")).toBe("KI");
    expect(initials("Meera Krishnan")).toBe("MK");
  });

  it("pads slide counters", () => {
    expect(pad2(1)).toBe("01");
    expect(pad2(12)).toBe("12");
  });

  it("formats area", () => {
    expect(formatArea(24000)).toBe("24,000 sq.ft.");
  });
});
