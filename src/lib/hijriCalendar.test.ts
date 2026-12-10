import { describe, expect, it } from "vitest";
import { campaignDatesFromHijri, hijriToGregorian, isoDate } from "./hijriCalendar";

describe("Hijri campaign calendar", () => {
  it("converts 1 Rajab 1447 to its Gregorian index", () => {
    expect(isoDate(hijriToGregorian(1447, 7, 1))).toBe("2025-12-21");
  });

  it("derives a 90-day Gregorian index from a Hijri start", () => {
    const dates = campaignDatesFromHijri(1447, 7, 1);
    expect(dates.startDate).toBe("2025-12-21");
    expect(dates.endDate).toBe("2026-03-20");
  });
});
