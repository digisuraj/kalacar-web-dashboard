import { describe, expect, it } from "vitest";
import { indiaToday, isDay, periodRange } from "../../src/date-range";

describe("periods", () => {
  it("uses India's date", () => {
    expect(indiaToday(Date.parse("2026-12-25T18:29:00Z"))).toBe("2026-12-25");
    expect(indiaToday(Date.parse("2026-12-25T18:31:00Z"))).toBe("2026-12-26");
  });
  it("works out each period, across months and years", () => {
    const on = "2027-01-03";
    expect(periodRange("today", on)).toEqual({ from: on, to: on });
    expect(periodRange("yesterday", on)).toEqual({ from: "2027-01-02", to: "2027-01-02" });
    expect(periodRange("days7", on)).toEqual({ from: "2026-12-28", to: on });
    expect(periodRange("month", on)).toEqual({ from: "2027-01-01", to: on });
    expect(periodRange("last_month", on)).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(periodRange("last_year", on)).toEqual({ from: "2026-01-01", to: "2026-12-31" });
    expect(periodRange("days365", on).from).toBe("2026-01-04");
    expect(isDay("2026-12-25")).toBe(true); expect(isDay("")).toBe(false); expect(isDay("2026-13-40")).toBe(false);
  });
});
