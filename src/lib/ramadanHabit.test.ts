import { describe, expect, it } from "vitest";
import { campaignEndDate, dayNumber, phaseForDay, validateGoals, weeklyTrend } from "./ramadanHabit";

describe("Ramadan habit tracker rules", () => {
  it("accepts exactly one to three unique goals", () => {
    expect(validateGoals([])).toBe(false);
    expect(validateGoals(["quran", "quran"])).toBe(false);
    expect(validateGoals(["quran", "prayer", "charity"])).toBe(true);
    expect(validateGoals(["quran", "prayer", "fasting", "charity"])).toBe(false);
  });
  it("creates an exact 90-day campaign", () => {
    expect(campaignEndDate("2027-01-01")).toBe("2027-03-31");
    expect(dayNumber("2027-01-01", "2027-03-31")).toBe(90);
  });
  it("maps the three campaign phases", () => {
    expect(phaseForDay(1)?.key).toBe("rajab");
    expect(phaseForDay(30)?.key).toBe("rajab");
    expect(phaseForDay(31)?.key).toBe("shaban");
    expect(phaseForDay(61)?.key).toBe("ramadan");
    expect(phaseForDay(91)).toBeNull();
  });
  it("compares a participant with their own previous week", () => {
    const records = [
      { progress_date: "2027-01-01", completed_item_ids: ["a"], is_udzur: false },
      { progress_date: "2027-01-08", completed_item_ids: ["a", "b"], is_udzur: false },
    ];
    expect(weeklyTrend(records, "2027-01-01", 1, 2)).toBe("up");
  });
});
