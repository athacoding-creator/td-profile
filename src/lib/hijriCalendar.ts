export const HIJRI_MONTHS_ID = [
  "Muharam", "Safar", "Rabiulawal", "Rabiulakhir", "Jumadilawal", "Jumadilakhir",
  "Rajab", "Sya'ban", "Ramadhan", "Syawal", "Zulkaidah", "Zulhijah",
] as const;

export function isHijriLeapYear(year: number) {
  return ((year * 11 + 14) % 30) < 11;
}

/** Converts a civil/tabular Hijri date to a UTC Gregorian date. Admin may adjust the resulting date for local moon-sighting. */
export function hijriToGregorian(year: number, month: number, day: number): Date {
  const julianDay = Math.floor((11 * year + 3) / 30) + 354 * year + 30 * month - Math.floor((month - 1) / 2) + day + 1948440 - 385;
  let l = julianDay + 68569;
  const n = Math.floor((4 * l) / 146097);
  l -= Math.floor((146097 * n + 3) / 4);
  const i = Math.floor((4000 * (l + 1)) / 1461001);
  l -= Math.floor((1461 * i) / 4) - 31;
  const j = Math.floor((80 * l) / 2447);
  const dayGregorian = l - Math.floor((2447 * j) / 80);
  l = Math.floor(j / 11);
  const monthGregorian = j + 2 - 12 * l;
  const yearGregorian = 100 * (n - 49) + i + l;
  return new Date(Date.UTC(yearGregorian, monthGregorian - 1, dayGregorian));
}

export function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function campaignDatesFromHijri(year: number, month = 7, day = 1) {
  const start = hijriToGregorian(year, month, day);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 89);
  return { startDate: isoDate(start), endDate: isoDate(end) };
}

export function formatHijriDate(value: string | Date, locale = "id-ID") {
  const date = typeof value === "string" ? new Date(`${value}T12:00:00Z`) : value;
  return new Intl.DateTimeFormat(`${locale}-u-ca-islamic-umalqura-nu-latn`, {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  }).format(date);
}

export function hijriParts(value: string | Date) {
  const date = typeof value === "string" ? new Date(`${value}T12:00:00Z`) : value;
  const parts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", {
    day: "numeric", month: "numeric", year: "numeric", timeZone: "UTC",
  }).formatToParts(date);
  return {
    day: Number(parts.find((part) => part.type === "day")?.value),
    month: Number(parts.find((part) => part.type === "month")?.value),
    year: Number(parts.find((part) => part.type === "year")?.value),
  };
}
