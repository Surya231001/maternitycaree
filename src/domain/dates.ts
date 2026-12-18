// Pure calendar-day helpers. Days are "YYYY-MM-DD" strings in India Standard
// Time (the display timezone); arithmetic is done in UTC so DST never applies.
const DAY_MS = 86_400_000;
const istDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today's calendar date in IST. */
export const todayOf = (now: Date = new Date()) => istDay.format(now);
export const addDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
