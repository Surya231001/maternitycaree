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

/** A "YYYY-MM-DDTHH:mm" form value entered as IST, as a UTC ISO string (null if invalid). */
export const istLocalToIso = (local: string) => {
  const ms = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(local)
    ? Date.parse(`${local.slice(0, 16)}:00+05:30`)
    : NaN;
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
};
/** A UTC ISO string as the "YYYY-MM-DDTHH:mm" form value in IST. */
export const isoToIstLocal = (iso: string) =>
  new Date(Date.parse(iso) + 330 * 60_000).toISOString().slice(0, 16);
