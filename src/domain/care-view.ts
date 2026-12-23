/**
 * Display rules for the patient and caregiver screens. Pure functions: every
 * date is an IST calendar date ("YYYY-MM-DD") and `today` is passed in.
 */
import type { DayVisit } from "./care-foundation";

export type CareRow = Record<string, string | number | boolean | null | string[]>;
const str = (row: CareRow | undefined, name: string) =>
  row && typeof row[name] === "string" ? (row[name] as string) : "";

const IST = "Asia/Kolkata";
export const istDate = (value: Date | string): string =>
  new Intl.DateTimeFormat("en-CA", { timeZone: IST }).format(
    typeof value === "string" ? new Date(value) : value,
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

export const clock = (time: string): string => {
  const [h = 0, m = 0] = time.split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};

export const firstName = (fullName: string): string =>
  fullName.replace(/^Dr\.\s+/, "").split(" ")[0] ?? fullName;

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
    case "arrived":
      return { label: "Arrived", text: "", booked: true };
    case "changing":
      return {
        label: "Being changed",
        text: "The care team is changing this visit. The new time appears on Today.",
        booked: false,
      };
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
/**
 * Every visit of the people on this page, in one list. For today, the board is the truth, so a booking for today
 * is replaced by its line on the board. Every screen that lists visits reads this, never one list alone.
 */
export const allVisits = (
  bookings: CareRow[],
  day: { date: string; visits: DayVisit[]; status: { id: string; name: string }[] },
): CareRow[] => {
  const onBoard = day.visits.filter((v) => v.patient_id);
  const at = (date: string, time: string) => `${date}T${time}:00+05:30`;
  return [
    ...bookings.filter(
      (b) =>
        !(
          str(b, "status") === "confirmed" &&
          !str(b, "child_id") &&
          visitDay(b) === day.date &&
          onBoard.some((v) => v.patient_id === str(b, "patient_id"))
        ),
    ),
    ...onBoard.map((v): CareRow => {
      const later = v.state === "later" && v.later_on ? v.later_on : "";
      const when = later ? at(later, v.later_time ?? "09:00") : at(day.date, v.time);
      const status =
        v.state === "cancelled" || v.state === "arrived"
          ? v.state
          : ["booked", "moved", "coming"].includes(v.state) || (later && v.later_time)
            ? "confirmed"
            : later
              ? "requested"
              : "changing";
      return {
        id: v.id,
        patient_id: v.patient_id ?? "",
        child_id: null,
        type: v.kind,
        status,
        requested_for: when,
        confirmed_for: when,
        location: day.status.find((d) => d.id === v.doctor_id)?.name ?? "",
        on_board: true,
      };
    }),
  ];
};
/** Visits still ahead: confirmed, requested or with scheduling, today or later. */
export const upcomingVisits = (visits: CareRow[], today: string): CareRow[] =>
  visits
    .filter(
      (v) =>
        ["confirmed", "changing", "requested", "sent_to_scheduling"].includes(str(v, "status")) &&
        visitDay(v) >= today,
    )
    .sort((a, b) => visitDay(a).localeCompare(visitDay(b)));

export const isSunday = (day: string): boolean => noon(day).getUTCDay() === 0;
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
  if (isSunday(day)) return "The clinic is closed on Sundays. Choose another day.";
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

export const formatDateTime = (stamp: string): string =>
  stamp ? `${formatDay(istDate(stamp))}, ${clock(formatTime(stamp))}` : "";

/* ---- Symptom check: fixed rules only. AI never decides urgency. ---- */
export type Urgency = "urgent" | "same_day" | "routine";
const RANK: Record<string, number> = { urgent: 0, same_day: 1, routine: 2 };
export const higherUrgency = (a: Urgency, b: Urgency): Urgency =>
  (RANK[a] ?? 1) <= (RANK[b] ?? 1) ? a : b;
/** Highest urgency among the rules that match; a symptom with no matching rule is same_day. */
export const urgencyFor = (
  rules: { severity: string; urgency: string }[],
  severity: string,
): Urgency => {
  const hits = rules
    .filter((r) => r.severity === "any" || r.severity.split(",").includes(severity))
    .map((r) => r.urgency)
    .filter((u): u is Urgency => u in RANK);
  return (
    hits.reduce<Urgency | undefined>((best, u) => (best ? higherUrgency(best, u) : u), undefined) ??
    "same_day"
  );
};
/** Exact owner-supplied guidance, bundled so it shows with no network. */
export const GUIDANCE = {
  urgent: {
    title: "This needs care now.",
    body: "Call 112 or go to the nearest emergency department. Don’t wait for a reply here.",
  },
  same_day: {
    title: "Speak to the clinic today.",
    body: "If it’s closed or you feel worse, go to the nearest hospital.",
  },
  routine: {
    title: "This doesn’t look urgent.",
    body: "Your care team will read it during clinic hours. If you feel worse, or you’re not sure, get care now.",
  },
  offline: {
    title: "Not sent yet.",
    body: "You’re offline. If you need help, call or go in person.",
  },
  self_harm: {
    title: "You deserve support right now.",
    body: "Call Tele-MANAS on 14416 or 112. Stay with someone you trust.",
  },
} as const;
export const isSelfHarm = (symptomId: string) => symptomId.includes("harming_myself");

/* ---- Clinician queue ---- */
/** Urgent, then same day, then routine; within each, the longest waiting first. Closed reports last. */
export const sortQueue = (queue: CareRow[]): CareRow[] =>
  [...queue].sort((a, b) => {
    const closed = Number(str(a, "status") === "closed") - Number(str(b, "status") === "closed");
    if (closed) return closed;
    const rank = (RANK[str(a, "urgency")] ?? 3) - (RANK[str(b, "urgency")] ?? 3);
    return rank || str(a, "created_at").localeCompare(str(b, "created_at"));
  });
/** Waiting means nobody has answered yet. */
export const isUnanswered = (report: CareRow): boolean =>
  ["saved", "seen"].includes(str(report, "status"));
/** Opening a report is not answering it. It stays late until someone replies. */
export const isLate = (report: CareRow, now: Date): boolean =>
  isUnanswered(report) && isPastDue(str(report, "due_at"), now);
export const waitingLabel = (from: string, now: Date): string => {
  const mins = Math.max(0, Math.round((now.getTime() - new Date(from).getTime()) / 60_000));
  if (mins < 60) return `${mins} min`;
  if (mins < 48 * 60) return `${Math.floor(mins / 60)} h`;
  return `${Math.floor(mins / 1440)} days`;
};
export const isPastDue = (dueAt: string, now: Date): boolean =>
  !!dueAt && new Date(dueAt).getTime() < now.getTime();
export const stageLabel = (
  pregnancy: CareRow | undefined,
  children: CareRow[],
  today: string,
): string => {
  const status = str(pregnancy, "status");
  if (status === "loss") return "Pregnancy loss";
  if (status === "postpartum") {
    const born = str(children[0], "birth_date");
    return born ? `${daysBetween(born, today)} days after birth` : "After birth";
  }
  const due = str(pregnancy, "due_date");
  if (!due) return "";
  const weeks = pregnancyWeeks(due, today);
  return str(pregnancy, "dating_status") === "provisional"
    ? `About ${weeks} weeks`
    : `${weeks} weeks`;
};

/* ---- Coordinator board ---- */
export type BoardColumn = "to_do" | "waiting" | "done";
export const visitColumn = (status: string): BoardColumn =>
  status === "requested" || status === "missed"
    ? "to_do"
    : status === "sent_to_scheduling"
      ? "waiting"
      : "done";

/* ---- Caregiver: one practical action per shared step (owner-supplied) ---- */
export const CAREGIVER_ACTION: Record<string, string> = {
  "Haemoglobin test": "Help Asha get to the test and keep the report.",
  "28-week visit": "Plan the travel and bring her reports.",
  "Birth plan talk": "Ask Asha what support she wants from you.",
  "Pack your hospital bag": "Pack it together and keep the ID ready.",
  "Blood and urine tests": "Go along to the tests and keep the reports safe.",
  "Baby growth scan": "Plan the travel and go to the scan together.",
  "Repeat haemoglobin test": "Help with the travel and keep the report.",
  "Food and activity advice": "Join the talk, so you can plan meals together.",
};

/* ---- Baby record ---- */
export type VaccineStatus = "given" | "due" | "overdue" | "upcoming";
/** Given only with a recorded date and source; otherwise placed by its due window against today. */
export const vaccineStatus = (v: CareRow, today: string): VaccineStatus => {
  if (str(v, "status") === "given" && str(v, "given_on") && str(v, "source")) return "given";
  if (today < str(v, "due_start")) return "upcoming";
  return today > str(v, "due_end") ? "overdue" : "due";
};
export const VACCINE_LABEL: Record<VaccineStatus, string> = {
  given: "Given",
  due: "Due",
  overdue: "Overdue",
  upcoming: "Upcoming",
};
