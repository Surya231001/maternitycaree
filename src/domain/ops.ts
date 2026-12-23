import { clock } from "./care-view";
import type { Day, DayStatus, DayVisit } from "./care-foundation";

export { clock };

/** Pure rules for the hospital's day. The database checks the same rules again before saving. */
export const STATE_LABEL: Record<string, string> = {
  open: "Open",
  closed: "Closed",
  available: "Available",
  in_theatre: "In theatre",
  running_late: "Running late",
  on_leave: "On leave",
  free: "Free",
  in_use: "In use",
  cleaning: "Being cleaned",
};
export const STATES: Record<DayStatus["kind"], string[]> = {
  clinic: ["open", "closed"],
  doctor: ["available", "in_theatre", "running_late", "on_leave"],
  theatre: ["free", "in_use", "cleaning"],
};
/** An operation or cleaning has a start and an end. A late doctor has only the time she starts. */
export const hasSpan = (state: string) => ["in_theatre", "in_use", "cleaning"].includes(state);
export const isGood = (state: string) => ["open", "available", "free"].includes(state);

const span = (s: DayStatus): string =>
  s.from && s.until
    ? `from ${clock(s.from)} to ${clock(s.until)}`
    : s.until
      ? `until ${clock(s.until)}`
      : "";
export const stateText = (s: DayStatus): string =>
  s.state === "running_late" && s.until
    ? `Running late, starts at ${clock(s.until)}`
    : s.state === "on_leave"
      ? "On leave today"
      : [STATE_LABEL[s.state] ?? s.state, span(s)].filter(Boolean).join(" ");
/** The other half of the same fact: which theatre she is in, or who is using it. */
export const stateDetail = (day: Day, s: DayStatus): string =>
  s.note || (day.status.find((x) => x.id === s.theatre_id)?.name ?? "");
/** The doctor using this theatre, if one is. Her line is the one to change. */
export const usedBy = (day: Day, theatreId: string): DayStatus | undefined =>
  day.status.find((x) => x.theatre_id === theatreId);
/** Theatres a doctor can take now: free ones, or the one she already has. */
export const openTheatres = (day: Day, doctor: DayStatus): DayStatus[] =>
  day.status.filter(
    (x) => x.kind === "theatre" && (x.state === "free" || x.id === doctor.theatre_id),
  );

/** Why this doctor can't see someone at this time, or undefined when they can. */
export const blockedBy = (day: Day, doctorId: string, time: string): string | undefined => {
  const doctor = day.status.find((s) => s.id === doctorId);
  if (!doctor) return "No doctor";
  const place = day.status.find((s) => s.id === doctor.place_id);
  if (doctor.state === "on_leave") return `${doctor.name} is on leave today`;
  if (place?.state === "closed") return `${place.name} is closed`;
  if (doctor.state === "running_late" && (!doctor.until || time < doctor.until))
    return `${doctor.name} is running late${doctor.until ? ` and starts at ${clock(doctor.until)}` : ""}`;
  if (
    doctor.state === "in_theatre" &&
    (!doctor.from || time >= doctor.from) &&
    (!doctor.until || time < doctor.until)
  )
    return `${doctor.name} is in theatre ${span(doctor)}`.trim();
  return undefined;
};
/** What the care team must sort out for this visit, or undefined when nothing. */
export const visitProblem = (day: Day, v: DayVisit): string | undefined =>
  v.state === "cancelled"
    ? `She cancelled: ${v.reason}`
    : v.state === "other_day"
      ? `She asked for another day, ${v.reason}`
      : v.state === "booked" || v.state === "moved"
        ? blockedBy(day, v.doctor_id, v.time)
        : undefined;
/** What her doctor reads about today's visit. It must agree with the care team's list. */
export const todayLine = (day: Day, v: DayVisit): string => {
  if (v.state === "arrived") return "She is here now.";
  if (v.state === "offered") return "Choosing a new time for today’s visit.";
  if (["booked", "moved"].includes(v.state))
    return blockedBy(day, v.doctor_id, v.time)
      ? `Her ${clock(v.time)} visit today needs a new time. The care team is on it.`
      : `Visit today at ${clock(v.time)}.`;
  return "The care team is changing today’s visit.";
};
/** She is here, or will be: her visit today can go ahead. */
export const seenToday = (day: Day, v: DayVisit): boolean =>
  ["booked", "moved", "arrived", "coming"].includes(v.state) && !visitProblem(day, v);
export const problems = (day: Day) =>
  day.visits.flatMap((visit) => {
    const why = visitProblem(day, visit);
    return why ? [{ visit, why }] : [];
  });

/** The mother who can't be moved to another day comes first, so she gets the soonest time. */
export const urgentFirst = <T extends { visit: DayVisit }>(list: T[]): T[] =>
  [...list].sort((a, b) => Number(b.visit.see_today !== "") - Number(a.visit.see_today !== ""));
/** Days a visit can move to, from tomorrow up to `last`. Sundays are left out. */
export const laterDays = (today: string, last: string | null | undefined): string[] => {
  const days: string[] = [];
  if (!last) return days;
  const at = new Date(`${today}T00:00:00Z`);
  for (;;) {
    at.setUTCDate(at.getUTCDate() + 1);
    const day = at.toISOString().slice(0, 10);
    if (day > last) return days;
    if (at.getUTCDay() !== 0) days.push(day);
  }
};
/** Is any doctor able to see someone right now? Busy, late and away all count as no. */
export const doctorFree = (day: Day): boolean =>
  day.status.some(
    (d) =>
      d.kind === "doctor" &&
      d.state === "available" &&
      day.status.find((p) => p.id === d.place_id)?.state !== "closed",
  );
export const COVER_KIND: Record<string, string> = {
  doctor: "Another doctor",
  nurse: "Nurse or midwife",
  partner: "Partner hospital",
};
/**
 * The same warning signs, in the same words, on every call and message about a changed visit.
 * The hospital's doctors must approve the words, and a native speaker must check the Hindi.
 */
export const SIGNS = {
  en: {
    ask: "Do you have any of these today: bleeding, a bad headache, blurred vision, sudden swelling of the face or hands, strong tummy pain, fever, trouble breathing, leaking water, or your baby moving less?",
    then: "If any of these starts, don’t wait for your visit. Come to the hospital now or call 112.",
  },
  hi: {
    ask: "क्या आज आपको इनमें से कुछ है: खून आना, तेज़ सिरदर्द, धुंधला दिखना, चेहरे या हाथों में अचानक सूजन, पेट में तेज़ दर्द, बुखार, साँस लेने में दिक्कत, पानी आना, या बच्चे का कम हिलना?",
    then: "इनमें से कुछ भी हो तो जाँच का इंतज़ार न करें। तुरंत अस्पताल आएँ या 112 पर फ़ोन करें।",
  },
} as const;
export type Language = keyof typeof SIGNS;

/** Kept with the visit when she cancelled first, so nobody expects her at the old time. */
export const SHE_CANCELLED = "You cancelled your earlier time";
export const SHE_ASKED = "You asked for another day";
/** What she is told about why, when the change was hers. */
export const herChange = (v: DayVisit): string | undefined =>
  v.state === "cancelled" ? SHE_CANCELLED : v.state === "other_day" ? SHE_ASKED : undefined;
/** Mothers who may still arrive for a visit that can't go ahead, because nobody has settled it with them. */
export const mayArrive = (day: Day): DayVisit[] =>
  day.visits.filter(
    (v) =>
      (v.state === "offered" && ![SHE_CANCELLED, SHE_ASKED].includes(v.reason)) ||
      ["asked", "come_now", "can_wait", "coming"].includes(v.state) ||
      (!["cancelled", "other_day"].includes(v.state) && visitProblem(day, v)),
  );
export const callsText = (calls: number): string =>
  calls === 0 ? "" : `Called ${calls === 1 ? "once" : `${calls} times`}, no answer`;

export type Slot = { doctor_id: string; time: string };
/** The clinic's times: 9:00 to 4:30, on the hour or half hour. `cc_day_free` checks the same. */
export const HALF_HOURS = Array.from(
  { length: 16 },
  (_, i) => `${String(9 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`,
);
export const HOLD_MINUTES = 30;
/** When the offered times stop being kept for her. */
export const heldUntil = (visit: DayVisit): Date | undefined =>
  visit.state === "offered" && visit.offered_at
    ? new Date(new Date(visit.offered_at).getTime() + HOLD_MINUTES * 60_000)
    : undefined;
const stillHeld = (visit: DayVisit, now: Date): boolean => {
  const until = heldUntil(visit);
  return !until || until > now;
};
/** Free times today, later than the visit's own time first, so nobody is asked to come earlier than planned. */
export const freeSlots = (day: Day, visit: DayVisit, now = new Date()): Slot[] => {
  const held = new Set(
    day.visits
      .filter((v) => v.id !== visit.id)
      .flatMap((v) =>
        v.state === "offered"
          ? stillHeld(v, now)
            ? v.offers.map((o) => o.doctor_id + o.time)
            : []
          : ["booked", "arrived", "moved"].includes(v.state)
            ? [v.doctor_id + v.time]
            : [],
      ),
  );
  const all = day.status
    .filter((s) => s.kind === "doctor")
    .flatMap((d) =>
      HALF_HOURS.filter((t) => !blockedBy(day, d.id, t) && !held.has(d.id + t)).map((time) => ({
        doctor_id: d.id,
        time,
      })),
    );
  const later = (s: Slot) => Number(s.time <= visit.time);
  return all.sort(
    (a, b) =>
      later(a) - later(b) ||
      a.time.localeCompare(b.time) ||
      Number(a.doctor_id !== visit.doctor_id) - Number(b.doctor_id !== visit.doctor_id),
  );
};
/** Two choices: the soonest, and the soonest with her own doctor (or the next one after). */
export const suggestSlots = (day: Day, visit: DayVisit): Slot[] => {
  const free = freeSlots(day, visit);
  const first = free[0];
  if (!first) return [];
  const second =
    free.find((s) => s !== first && s.doctor_id === visit.doctor_id && s.time > first.time) ??
    free[1];
  return second ? [first, second] : [first];
};

const clockHindi = (time: string): string => {
  const hour = Number(time.slice(0, 2));
  return `${hour < 12 ? "सुबह" : hour < 16 ? "दोपहर" : "शाम"} ${clock(time).slice(0, -3)} बजे`;
};
/** Ready to paste into WhatsApp. She answers with a number, so she needs no app and no typing. */
export const offerMessage = (day: Day, visit: DayVisit, language: Language = "en"): string => {
  const doctor = (id: string) => day.status.find((s) => s.id === id)?.name ?? "your doctor";
  const first = visit.name.split(" ")[0];
  const cancelled = [SHE_CANCELLED, SHE_ASKED].includes(visit.reason);
  const { ask, then } = SIGNS[language];
  if (language === "hi")
    return [
      `नमस्ते ${first}। ${
        cancelled
          ? "आज की आपकी जाँच के लिए नए समय ये हैं।"
          : `आज ${clockHindi(visit.time)} आपकी जाँच नहीं हो पाएगी, इसलिए अभी घर से न निकलें।`
      }`,
      "कौन-सा समय ठीक रहेगा?",
      ...visit.offers.map((o, i) => `${i + 1}: ${clockHindi(o.time)}, ${doctor(o.doctor_id)}`),
      "जवाब में सिर्फ़ नंबर लिखें। कोई समय ठीक न हो तो 0 लिखें, हम आपको फ़ोन करेंगे।",
      `${ask} अगर हाँ, तो 9 लिखें।`,
      then,
    ].join("\n");
  const why = cancelled
    ? "Here are new times for your visit today."
    : `${visit.reason}, so please don’t travel for your ${clock(visit.time)} visit yet.`;
  return [
    `Hello ${first}. ${why}`,
    "Which time suits you?",
    ...visit.offers.map((o, i) => `${i + 1}: ${clock(o.time)} with ${doctor(o.doctor_id)}`),
    "Reply with the number. If neither suits you, reply 0 and we’ll call you.",
    `${ask} If yes, reply 9.`,
    then,
  ].join("\n");
};

/** Where a mother plans to give birth. Unsure first, then the latest pregnancies nobody has asked. */
export const PLAN_LABEL: Record<string, string> = {
  not_asked: "Not asked yet",
  here: "With us",
  unsure: "Not sure",
  elsewhere: "Somewhere else",
};
export const LEAVE_REASONS = [
  "Wants a particular doctor",
  "A visit was cancelled or moved",
  "She couldn’t reach us",
  "Going to her parents’ home",
  "Her doctor advised a bigger hospital",
  "Her family prefers another hospital",
  "Cost",
  "Too far",
  "Something else",
] as const;
/** Asking is not enough. Each reason comes with one thing a small team can do about it, never pressure. */
export const OFFER: Record<(typeof LEAVE_REASONS)[number], string> = {
  "Wants a particular doctor":
    "You can offer: her visits booked with that doctor, and the days that doctor is here.",
  "A visit was cancelled or moved":
    "You can offer: her next visit booked now, with her own doctor.",
  "She couldn’t reach us": "You can offer: one name and number, and a time you’ll call.",
  "Going to her parents’ home":
    "You can offer: her records to take along, and the baby’s checks here when she comes back.",
  "Her doctor advised a bigger hospital": "Don’t persuade her. Send her records to that hospital.",
  "Her family prefers another hospital": "You can offer: a time for her family to meet the doctor.",
  Cost: "You can offer: a written estimate before she decides.",
  "Too far": "You can offer: a plan for when to leave home and who to call.",
  "Something else": "Ask her what would help.",
};
/** What the hospital still owes a mother from 20 weeks on, so nothing surprises her near the birth. */
export const stillToDo = (
  stay: { plan: string; estimate_given: boolean; after_birth: string },
  weeks: number | undefined,
  hasNextVisit: boolean,
): string[] =>
  weeks === undefined || weeks < 20
    ? []
    : [
        ...(stay.plan === "elsewhere" || hasNextVisit ? [] : ["book her next visit"]),
        ...(stay.plan === "elsewhere" || stay.estimate_given
          ? []
          : ["give a written cost estimate"]),
        ...(stay.after_birth === "not_asked" ? ["ask about the baby’s checks"] : []),
      ];
const PLAN_ORDER: Record<string, number> = { unsure: 0, not_asked: 1, here: 2, elsewhere: 3 };
/** Mothers whose visit today was cancelled, moved, offered again or can no longer go ahead. */
export const visitsChanged = (day: Day): Set<string> =>
  new Set(
    day.visits
      .filter((v) => !["booked", "arrived"].includes(v.state) || visitProblem(day, v))
      .flatMap((v) => (v.patient_id ? [v.patient_id] : [])),
  );
const undecided = (plan: string) => plan === "unsure" || plan === "not_asked";
export const sortStays = <T extends { patient_id: string; plan: string; due_date: string | null }>(
  stays: T[],
  changed: Set<string> = new Set(),
): T[] =>
  [...stays].sort(
    (a, b) =>
      Number(undecided(b.plan) && changed.has(b.patient_id)) -
        Number(undecided(a.plan) && changed.has(a.patient_id)) ||
      (PLAN_ORDER[a.plan] ?? 9) - (PLAN_ORDER[b.plan] ?? 9) ||
      (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"),
  );

/** Reasons a hospital can act on come first; the rest are her choice or her circumstances. */
export const REASONS: { id: string; label: string; ours: boolean }[] = [
  { id: "visit_changed", label: "We cancelled or moved her visit", ours: true },
  { id: "no_follow_up", label: "She missed a visit and nobody called", ours: true },
  { id: "no_answer", label: "She called and couldn’t reach us", ours: true },
  { id: "family", label: "Trusted another doctor or hospital more", ours: false },
  { id: "parents_home", label: "Went to her parents’ home for the birth", ours: false },
  { id: "referred", label: "Sent to a bigger hospital for safety", ours: false },
  { id: "cost", label: "Cost", ours: false },
  { id: "distance", label: "Too far", ours: false },
  { id: "unknown", label: "We don’t know", ours: false },
];
export const lostToUs = (reasons: Record<string, number>) =>
  REASONS.filter((r) => r.ours).reduce((sum, r) => sum + (reasons[r.id] ?? 0), 0);
/** Proposed price, in rupees a month. */
export const MONTHLY_FEE = 3000;
/** What keeping a share of the mothers we lost ourselves would mean. Rounded down, never up. */
export const estimate = (
  r: { registered: number; delivered_here: number; left_reasons: Record<string, number> },
  keepPercent: number,
  perDelivery: number,
  /** What this tool costs over the same six months. */
  fee = MONTHLY_FEE * 6,
) => {
  const more = Math.floor((lostToUs(r.left_reasons) * keepPercent) / 100);
  return {
    more,
    now: Math.round((r.delivered_here / r.registered) * 100),
    then: Math.round(((r.delivered_here + more) / r.registered) * 100),
    money: Math.round(more * perDelivery),
    fee,
    /** Births that cover the fee, or undefined when a delivery earns nothing. */
    payback: perDelivery > 0 ? Math.ceil(fee / perDelivery) : undefined,
  };
};
export const rupees = (n: number): string =>
  n >= 10_000_000
    ? `₹${Number((n / 10_000_000).toFixed(1))} crore`
    : n >= 100_000
      ? `₹${Number((n / 100_000).toFixed(1))} lakh`
      : `₹${n.toLocaleString("en-IN")}`;

/** The label beside her name. A mother who has the app needs none; one added from a sheet with no record is "Not registered". */
export const dayTag = (v: DayVisit): "Not registered" | "No smartphone" | undefined =>
  !v.phone_only
    ? undefined
    : !v.patient_id && v.id.startsWith("import-")
      ? "Not registered"
      : "No smartphone";
/** The number saved with her visit, for Neha's call. Only the care coordinator's screen receives it. */
export const callNumber = (v: DayVisit): string =>
  v.phone?.trim() ? `Her number: ${v.phone.trim()}.` : "";
