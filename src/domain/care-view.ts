/**
 * Display rules for the patient and caregiver screens. Pure functions: every
 * date is an IST calendar date ("YYYY-MM-DD") and `today` is passed in.
 */
export type CareRow = Record<string, string | number | boolean | null | string[]>;
const str = (row: CareRow | undefined, name: string) =>
  row && typeof row[name] === "string" ? (row[name] as string) : "";

const IST = "Asia/Kolkata";
export const istDate = (value: Date | string): string =>
  new Intl.DateTimeFormat("en-CA", { timeZone: IST }).format(
    typeof value === "string" ? new Date(value) : value,
  );
export const istHour = (now: Date): number =>
  Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: IST, hour: "2-digit", hourCycle: "h23" }).format(
      now,
    ),
  );

const noon = (day: string) => new Date(day.slice(0, 10) + "T12:00:00+05:30");
/** Whole days from `from` to `to`; negative when `to` is earlier. */
export const daysBetween = (from: string, to: string): number =>
  Math.round((noon(to).getTime() - noon(from).getTime()) / 86_400_000);
export const addDays = (day: string, n: number): string =>
  istDate(new Date(noon(day).getTime() + n * 86_400_000));

export const formatDay = (day: string): string =>
  day
    ? new Intl.DateTimeFormat("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
        timeZone: IST,
      }).format(day.length === 10 ? noon(day) : new Date(day))
    : "Date to confirm";
export const formatTime = (stamp: string): string =>
  new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: IST,
  }).format(new Date(stamp));

export const firstName = (fullName: string): string =>
  fullName.replace(/^Dr\.\s+/, "").split(" ")[0] ?? fullName;

export const greeting = (hour: number): string =>
  hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

/** Completed weeks of pregnancy, counted back from a due date at 40 weeks. */
export const pregnancyWeeks = (dueDate: string, today: string): number =>
  Math.max(0, Math.floor((280 - daysBetween(today, dueDate)) / 7));

export const dueLabel = (dueEnd: string, today: string): string => {
  const d = daysBetween(today, dueEnd);
  if (d === 0) return "due today";
  if (d === 1) return "due tomorrow";
  if (d > 1) return `due in ${d} days`;
  return d === -1 ? "was due yesterday" : `was due ${-d} days ago`;
};

export const ageLabel = (birthDate: string, today: string): string => {
  const d = Math.max(0, daysBetween(birthDate, today));
  if (d < 14) return d === 1 ? "1 day old" : `${d} days old`;
  if (d < 91) return `${Math.floor(d / 7)} weeks old`;
  return `${Math.floor(d / 30.4375)} months old`;
};

const OPEN_STEP = ["next", "confirmed", "upcoming"];
const byDue = (a: CareRow, b: CareRow) =>
  str(a, "due_end").localeCompare(str(b, "due_end")) || str(a, "id").localeCompare(str(b, "id"));
export const sortSteps = (steps: CareRow[]): CareRow[] => [...steps].sort(byDue);
/** The step marked next by the care team, else the earliest step still to come. */
export const nextStep = (steps: CareRow[]): CareRow | undefined =>
  steps.find((s) => str(s, "status") === "next") ??
  sortSteps(steps.filter((s) => OPEN_STEP.includes(str(s, "status"))))[0];
export const missedSteps = (steps: CareRow[]): CareRow[] =>
  sortSteps(steps.filter((s) => str(s, "status") === "missed"));
/** Open steps due within the next seven days, for the caregiver's week. */
export const stepsThisWeek = (steps: CareRow[], today: string): CareRow[] =>
  sortSteps(
    steps.filter((s) => {
      const d = daysBetween(today, str(s, "due_end"));
      return OPEN_STEP.includes(str(s, "status")) && d >= 0 && d <= 7;
    }),
  );

export const STEP_LABEL: Record<string, string> = {
  done: "Done",
  next: "Next",
  confirmed: "Visit confirmed",
  upcoming: "Coming up",
  missed: "Missed",
  cancelled: "Cancelled",
  not_applicable: "Not needed",
};

/** A visit reads as confirmed only when its record says so. */
export const visitStatus = (status: string): { label: string; text: string; booked: boolean } => {
  switch (status) {
    case "confirmed":
      return { label: "Confirmed", text: "Your visit is confirmed.", booked: true };
    case "requested":
      return {
        label: "Requested",
        text: "Request received. This visit isn’t booked yet.",
        booked: false,
      };
    case "sent_to_scheduling":
      return {
        label: "With scheduling",
        text: "With the scheduling team. This visit isn’t booked yet.",
        booked: false,
      };
    case "missed":
      return { label: "Missed", text: "This visit was missed.", booked: false };
    case "declined":
      return { label: "Declined", text: "This request was declined.", booked: false };
    default:
      return { label: "Cancelled", text: "This request was cancelled.", booked: false };
  }
};
export const visitDay = (visit: CareRow): string =>
  istDate(str(visit, "confirmed_for") || str(visit, "requested_for"));
/** Visits still ahead: confirmed, requested or with scheduling, today or later. */
export const upcomingVisits = (visits: CareRow[], today: string): CareRow[] =>
  visits
    .filter(
      (v) =>
        ["confirmed", "requested", "sent_to_scheduling"].includes(str(v, "status")) &&
        visitDay(v) >= today,
    )
    .sort((a, b) => visitDay(a).localeCompare(visitDay(b)));

export const VISIT_TYPES = [
  { value: "routine visit", label: "Routine visit" },
  { value: "follow-up", label: "Follow-up" },
] as const;
/** Why a requested date cannot be used, or undefined when it can. */
export const visitDateProblem = (day: string, today: string): string | undefined => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(noon(day).getTime()))
    return "Choose a date.";
  const d = daysBetween(today, day);
  if (d < 1) return "Choose a date from tomorrow onwards.";
  if (d > 180) return "Choose a date within the next six months.";
  if (noon(day).getUTCDay() === 0) return "The clinic is closed on Sundays. Choose another day.";
  return undefined;
};

export const SHARE_CATEGORIES = [
  { id: "visits", label: "Visits", detail: "Dates, places and whether a visit is confirmed" },
  { id: "care_plan", label: "Care plan", detail: "Your care steps and when they are due" },
  { id: "warning_signs", label: "Warning signs", detail: "The signs that mean you need care now" },
] as const;
export const isShared = (
  consents: CareRow[],
  patientId: string,
  granteeId: string,
  category: string,
): boolean =>
  consents.some(
    (c) =>
      str(c, "patient_id") === patientId &&
      str(c, "grantee_id") === granteeId &&
      str(c, "category") === category &&
      str(c, "status") === "granted",
  );

export const REPORT_STATUS: Record<string, string> = {
  saved: "Saved",
  seen: "Seen",
  answered: "Answered",
  closed: "Closed",
};
export const CONTACT_CHOICES = [
  { value: "app", label: "In this app" },
  { value: "sms", label: "Text message" },
  { value: "phone", label: "Phone call" },
] as const;
export const TEAM_ROLE: Record<string, string> = {
  owner: "Care owner",
  backup: "Backup clinician",
  coordinator: "Coordinator",
};
