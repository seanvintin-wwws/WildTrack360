import { describe, it, expect } from "vitest";
import { victorianYear } from "./year";

describe("victorianYear", () => {
  it("gives 1 January intakes the new year (date picker stores Melbourne midnight)", () => {
    // 1 Jan 2027 00:00 in Melbourne is 31 Dec 2026 13:00 UTC
    expect(victorianYear("2026-12-31T13:00:00.000Z")).toBe(2027);
    expect(victorianYear(new Date("2027-01-01T10:00:00+11:00"))).toBe(2027);
  });

  it("keeps 31 December in the old year", () => {
    expect(victorianYear("2026-12-31T12:59:59.000Z")).toBe(2026); // 23:59:59 Melbourne
    expect(victorianYear(new Date("2026-12-31T00:00:00+11:00"))).toBe(2026);
  });

  it("handles winter (no daylight saving) and date-only strings", () => {
    expect(victorianYear("2026-06-15T14:00:00.000Z")).toBe(2026);
    expect(victorianYear("2027-01-01")).toBe(2027);
  });

  it("rejects an invalid date", () => {
    expect(() => victorianYear("not a date")).toThrow();
  });
});
