// Dates for the period pickers: whole days in India, both ends included.
export type DateRange = { from: string; to: string };
export type PeriodKey = "today" | "yesterday" | "days7" | "days15" | "days30" | "month" | "last_month" | "days90" | "days180" | "days365" | "year" | "last_year" | "all" | "custom";
export const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: "today", label: "Today" }, { key: "yesterday", label: "Yesterday" }, { key: "days7", label: "Last 7 days" }, { key: "days15", label: "Last 15 days" }, { key: "days30", label: "Last 30 days" },
  { key: "month", label: "This month" }, { key: "last_month", label: "Last month" }, { key: "days90", label: "Last 3 months" }, { key: "days180", label: "Last 6 months" }, { key: "days365", label: "Last 12 months" },
  { key: "year", label: "This year" }, { key: "last_year", label: "Last year" }, { key: "all", label: "All time" }, { key: "custom", label: "Choose dates" },
];
/** Before the shop opened. */
const FIRST_DAY = "2026-01-01";

export const indiaToday = (now = Date.now()) => new Date(now + 5.5 * 3_600_000).toISOString().slice(0, 10);
const back = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);

/** The dates of a ready-made period. "Choose dates" has none of its own. */
export function periodRange(key: Exclude<PeriodKey, "custom">, today: string): DateRange {
  const year = Number(today.slice(0, 4)), monthStart = `${today.slice(0, 8)}01`, lastMonthEnd = back(monthStart, 1);
  switch (key) {
    case "today": return { from: today, to: today };
    case "yesterday": return { from: back(today, 1), to: back(today, 1) };
    case "month": return { from: monthStart, to: today };
    case "last_month": return { from: `${lastMonthEnd.slice(0, 8)}01`, to: lastMonthEnd };
    case "year": return { from: `${year}-01-01`, to: today };
    case "last_year": return { from: `${year - 1}-01-01`, to: `${year - 1}-12-31` };
    case "all": return { from: FIRST_DAY, to: today };
    default: return { from: back(today, Number(key.slice(4)) - 1), to: today };
  }
}

export const isDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(`${value}T00:00:00Z`));
export const showDay = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
