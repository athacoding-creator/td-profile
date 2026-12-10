export const HABIT_GOALS = ["quran", "prayer", "fasting", "charity"] as const;
export type HabitGoal = (typeof HABIT_GOALS)[number];

export const PHASES = [
  { key: "rajab", startDay: 1, endDay: 30, id: "Rajab: menanam", en: "Rajab: planting" },
  { key: "shaban", startDay: 31, endDay: 60, id: "Sya'ban: menyirami", en: "Sha'ban: watering" },
  { key: "ramadan", startDay: 61, endDay: 90, id: "Ramadhan: memanen", en: "Ramadan: harvesting" },
] as const;

export function validateGoals(goals: string[]): goals is HabitGoal[] {
  return goals.length >= 1 && goals.length <= 3 && goals.every((goal) => HABIT_GOALS.includes(goal as HabitGoal)) && new Set(goals).size === goals.length;
}

function utcDate(value: string | Date) {
  const date = typeof value === "string" ? new Date(`${value}T00:00:00Z`) : new Date(value);
  date.setUTCHours(0, 0, 0, 0);
  return date;
}

export function dayNumber(startDate: string, date: string | Date): number {
  return Math.floor((utcDate(date).getTime() - utcDate(startDate).getTime()) / 86_400_000) + 1;
}

export function campaignEndDate(startDate: string): string {
  const date = utcDate(startDate);
  date.setUTCDate(date.getUTCDate() + 89);
  return date.toISOString().slice(0, 10);
}

export function phaseForDay(day: number) {
  return PHASES.find((phase) => day >= phase.startDay && day <= phase.endDay) ?? null;
}

export function isoToday() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

export type DailyRecord = { progress_date: string; completed_item_ids: string[]; is_udzur: boolean };

export function weeklyScore(records: DailyRecord[], startDate: string, week: number, totalItems: number) {
  const firstDay = week * 7 + 1;
  const lastDay = Math.min(firstDay + 6, 90);
  return records.reduce((score, record) => {
    const day = dayNumber(startDate, record.progress_date);
    if (day < firstDay || day > lastDay || record.is_udzur || totalItems === 0) return score;
    return score + Math.min(record.completed_item_ids.length / totalItems, 1);
  }, 0);
}

export function weeklyTrend(records: DailyRecord[], startDate: string, week: number, totalItems: number): "up" | "same" | "down" {
  if (week <= 0) return "same";
  const current = weeklyScore(records, startDate, week, totalItems);
  const previous = weeklyScore(records, startDate, week - 1, totalItems);
  return current > previous ? "up" : current < previous ? "down" : "same";
}
