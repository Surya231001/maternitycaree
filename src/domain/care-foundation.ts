import { z } from "zod";

export const CARE_NAME = "CARE Companion";
export const CARE_ROLES = ["patient", "caregiver", "clinician", "coordinator", "admin"] as const;
export const entryPersona = (value: unknown): string | undefined => {
  if (typeof value !== "string") return undefined;
  const id = value.replace(/^p-/, "");
  return [
    "asha",
    "lakshmi",
    "farah",
    "kavya",
    "sunita",
    "grace",
    "meenakshi",
    "ritu",
    "anjali",
    "ravi",
    "meera",
    "kiran",
    "neha",
    "sam",
    "anita",
  ].includes(id)
    ? id
    : undefined;
};
const text = z.string().nullable();
const dayStatusSchema = z.object({
  id: z.string(),
  kind: z.enum(["clinic", "doctor", "theatre"]),
  name: z.string(),
  staff_id: text,
  place_id: text,
  state: z.string(),
  from: text,
  until: text,
  /** The operation theatre this doctor is using. The theatre's own line shows the same times. */
  theatre_id: text,
  note: z.string(),
  updated_by: text,
  updated_at: text,
});
const slotSchema = z.object({ doctor_id: z.string(), time: z.string() });
const dayVisitSchema = z.object({
  id: z.string(),
  patient_id: text,
  name: z.string(),
  phone_only: z.boolean(),
  kind: z.string(),
  doctor_id: z.string(),
  time: z.string(),
  first_time: z.string(),
  state: z.enum([
    "booked",
    "arrived",
    "cancelled",
    "offered",
    "moved",
    "asked",
    "come_now",
    "can_wait",
    "coming",
    "later",
    "other_day",
  ]),
  offers: z.array(slotSchema),
  reason: z.string(),
  /** From an imported sheet. Only the care coordinator receives it. */
  phone: text.optional(),
  /** Calls to her about this visit that nobody answered. */
  calls: z.number().default(0),
  offered_at: text.optional(),
  asked_at: text.optional(),
  later_on: text.optional(),
  later_time: text.optional(),
  decided_by: text.optional(),
  /** Why only a doctor can move this visit to another day, or empty. */
  see_today: z.string().default(""),
  /** The last day the care team can agree without a doctor. */
  move_by: text.optional(),
});
const dayEventSchema = z.object({
  id: z.string(),
  at: z.string(),
  actor: z.string(),
  role: z.string(),
  action: z.string(),
  count: z.number(),
  about: z.string(),
  detail: z.string(),
});
const dayNumbersSchema = z.object({
  days_ago: z.number(),
  date: z.string(),
  visits: z.number(),
  affected: z.number(),
  sorted: z.number(),
  reports: z.number(),
  reports_on_time: z.number(),
  home_readings: z.number(),
  booked_by_mothers: z.number(),
});
export type DayEvent = z.infer<typeof dayEventSchema>;
export type DayNumbers = z.infer<typeof dayNumbersSchema>;
const daySchema = z.object({
  date: z.string(),
  status: z.array(dayStatusSchema),
  visits: z.array(dayVisitSchema),
  /** For a mother: every free time later today, so the two offered are never her only choice. */
  free: z.array(slotSchema).default([]),
  /** For a mother: free times on the next days, by doctor. */
  slots: z
    .array(z.object({ doctor_id: z.string(), date: z.string(), times: z.array(z.string()) }))
    .default([]),
  /** What everyone did today, in order. Each person gets only what they may know. */
  log: z.array(dayEventSchema).default([]),
  /** Today first, then past days. For the floor manager and the care coordinator. */
  numbers: z.array(dayNumbersSchema).default([]),
  /** When each doctor sees mothers, every week. Monday is 1. */
  hours: z
    .array(
      z.object({
        doctor_id: z.string(),
        weekday: z.number(),
        from: z.string(),
        until: z.string(),
      }),
    )
    .default([]),
  /** Who checks a mother when no doctor is free today. */
  cover: z
    .object({ kind: z.enum(["doctor", "nurse", "partner"]), name: z.string() })
    .nullable()
    .default(null),
  /** Which version of the limits for moving a visit is in force, and who approved it. */
  rules: z
    .object({
      version: z.number(),
      status: z.enum(["draft", "approved"]),
      approved_by: text,
      approved_on: text,
      doctor_minutes: z.number(),
    })
    .nullable()
    .default(null),
});
/** Where one row of an imported sheet goes once the mother is known. */
const importPlace = z.object({
  group: z.enum(["new", "same", "different", "cannot"]),
  reason: z.string().optional(),
  locked: text.optional(),
  patient_id: text.optional(),
  name: text.optional(),
  visit: z.object({ id: z.string(), doctor_id: z.string(), time: z.string() }).optional(),
});
const staySchema = z.object({
  patient_id: z.string(),
  name: z.string(),
  phone_only: z.boolean(),
  due_date: text,
  plan: z.enum(["not_asked", "here", "unsure", "elsewhere"]),
  reason: z.string(),
  asked_at: text,
  estimate_given: z.boolean().default(false),
  after_birth: z.enum(["not_asked", "here", "elsewhere"]).default("not_asked"),
});
export type Day = z.infer<typeof daySchema>;
export type DayStatus = z.infer<typeof dayStatusSchema>;
export type DayVisit = z.infer<typeof dayVisitSchema>;
export type Stay = z.infer<typeof staySchema>;
const row = z.record(z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(z.string())]));
export const careSpaceSchema = z.object({
  activeId: z.string(),
  role: z.enum(CARE_ROLES),
  expiresAt: z.string(),
  personas: z.array(z.object({ id: z.string(), name: z.string(), role: z.enum(CARE_ROLES) })),
  counts: z.record(z.number().int().nonnegative()),
  clinic: row,
  profiles: z.array(row),
  pregnancies: z.array(row),
  children: z.array(row),
  care_plans: z.array(row),
  care_steps: z.array(row),
  appointments: z.array(row),
  symptom_reports: z.array(row),
  alerts: z.array(row),
  tasks: z.array(row),
  consents: z.array(row),
  audit_log: z.array(row),
  // Patient and caregiver screens. Absent keys mean "not available to this role".
  care_team: z.array(row).default([]),
  care_links: z.array(row).default([]),
  saved_questions: z.array(row).default([]),
  my_reports: z.array(row).default([]),
  warning_signs: z.array(row).default([]),
  notifications: z.array(row).default([]),
  templates: z.record(z.object({ title: z.string(), body: z.string() })).default({}),
  /** After day_import_check: where each row of the sheet goes. Nothing is saved yet. */
  import: z
    .object({
      rows: z.array(
        importPlace.extend({
          key: z.string(),
          group: z.enum(["new", "same", "different", "pick", "cannot"]),
          // A mother the row could be, why, and what saving would do if Neha picks her.
          candidates: z
            .array(
              z.object({
                who: z.string(),
                patient_id: text,
                name: z.string(),
                why: z.enum(["phone", "name", "both"]).optional(),
                place: importPlace.optional(),
              }),
            )
            .optional(),
          /** What "None of these, she is new" would do. */
          if_new: importPlace.optional(),
        }),
      ),
    })
    .optional(),
  /** After day_import: what this part did. */
  imported: z
    .object({ added: z.number(), changed: z.number(), skipped: z.number(), refused: z.number() })
    .optional(),
  today: z.string().default(""),
  // Symptom list with its fixed rules, held in the page so guidance works without a connection.
  symptoms: z
    .array(
      z.object({
        id: z.string(),
        label: z.string(),
        population: z.string(),
        rules: z.array(z.object({ severity: z.string(), urgency: z.string() })),
      }),
    )
    .default([]),
  queue: z.array(row).default([]),
  calls: z.array(row).default([]),
  rules: z.array(row).default([]),
  content: z.array(row).default([]),
  assigned_ids: z.array(z.string()).default([]),
  // Patient only: stage articles and the baby record.
  articles: z.array(z.object({ id: z.string(), title: z.string(), body: z.string() })).default([]),
  baby_vaccines: z.array(row).default([]),
  baby_growth: z.array(row).default([]),
  baby_feeds: z.array(row).default([]),
  milestones: z.array(row).default([]),
  milestones_seen: z.array(row).default([]),
  child_names: z.record(z.string()).default({}),
  // Health record: the person and assigned clinicians only.
  readings: z.array(row).default([]),
  health_facts: z.array(row).default([]),
  plan_changes: z.array(row).default([]),
  reading_rules: z.array(row).default([]),
  symptom_questions: z.array(row).default([]),
  // Clinician only.
  checks: z
    .array(
      z.object({
        alert_id: z.string(),
        answers: z.record(z.enum(["yes", "no", "unsure"])),
        reading_id: z.string().nullable(),
        reasons: z.array(z.string()),
      }),
    )
    .default([]),
  risks: z.array(row).default([]),
  patient_questions: z.array(row).default([]),
  // The hospital's day. Staff see all of it; a mother sees only her own visit.
  day: daySchema.default({ date: "", status: [], visits: [], cover: null, rules: null }),
  // Coordinator only: where each mother plans to give birth.
  stays: z.array(staySchema).default([]),
});
export type CareSpace = z.infer<typeof careSpaceSchema>;
export const field = (row: Record<string, unknown>, name: string) =>
  typeof row[name] === "string" ? (row[name] as string) : "";
export const readable = (value: string) => value.replaceAll("_", " ");
export function foundationSummary(space: CareSpace) {
  const active = space.personas.find((p) => p.id === space.activeId);
  if (!active || active.role !== space.role) throw new Error("Visitor profile is invalid");
  return { active, planCount: space.care_plans.length, visitCount: space.appointments.length };
}

/** Owner-supplied screen text, read from the stored message templates. */
export const template = (space: CareSpace, id: string) =>
  space.templates[id] ?? { title: "", body: "" };

const uuid = z.string().regex(/^[a-f0-9-]{36}$/);
const id60 = z.string().min(1).max(60);
const systolic = z.number().int().min(60).max(260);
const diastolic = z.number().int().min(30).max(160);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
/** The only changes a patient can make. The acting person always comes from the visitor session. */
/** One row of today's visit sheet. The time is one of HALF_HOURS in ops.ts: 09:00 to 16:30. */
const importRows = z
  .array(
    z.object({
      key: z.string().regex(/^[a-f0-9-]{36}:\d{1,4}$/),
      time: z.string().regex(/^(09|1[0-6]):(00|30)$/),
      name: z.string().trim().min(1).max(80),
      phone: z.string().max(20),
      kind: z.string().max(60),
      doctor_id: id60,
      /** Neha's pick when two mothers match: "p:<id>", "v:<visit id>", or "new". */
      who: z
        .string()
        .regex(/^(new|[pv]:[\w-]{1,70})$/)
        .optional(),
      /** Ticked: change her visit to the sheet's time and doctor. */
      change: z.boolean().optional(),
    }),
  )
  .min(1)
  .max(80);
export const careWriteSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("request_visit"),
    request_key: uuid,
    type: z.enum(["routine visit", "follow-up"]),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    child_id: z.string().max(40).optional(),
  }),
  z.object({ action: z.literal("cancel_visit"), id: z.string().min(1).max(60) }),
  z.object({
    action: z.literal("set_sharing"),
    grantee_id: z.string().min(1).max(40),
    category: z.enum(["visits", "care_plan", "warning_signs"]),
    granted: z.boolean(),
  }),
  z.object({
    action: z.literal("save_question"),
    request_key: uuid,
    question: z.string().trim().min(1).max(500),
  }),
  z.object({ action: z.literal("set_contact"), value: z.enum(["app", "sms", "phone"]) }),
  z.object({
    action: z.literal("report_check"),
    request_key: uuid,
    symptom: z.string().min(1).max(80),
    also: z.array(z.string().min(1).max(80)).max(12).optional(),
    severity: z.enum(["mild", "moderate", "severe"]),
    started_at: z.string().datetime(),
    note: z.string().max(500).optional(),
    child_id: z.string().max(40).optional(),
    answers: z.record(z.enum(["yes", "no", "unsure"])),
    systolic: systolic.optional(),
    diastolic: diastolic.optional(),
  }),
  // A patient records blood pressure or weight at home; a clinician records any kind for an assigned patient.
  z.object({
    action: z.literal("add_reading"),
    request_key: uuid,
    kind: z.enum(["blood_pressure", "haemoglobin", "glucose_2h", "weight", "urine_protein"]),
    systolic: systolic.optional(),
    diastolic: diastolic.optional(),
    value: z.number().min(0).max(500).optional(),
    taken_at: z.string().datetime(),
    patient_id: id60.optional(),
  }),
  // Clinician: propose extra care for a risk; a second clinician decides.
  z.object({
    action: z.literal("propose_change"),
    request_key: uuid,
    patient_id: id60,
    risk_code: id60,
    text: z.string().trim().max(500).optional(),
  }),
  z.object({
    action: z.literal("decide_change"),
    id: id60,
    approve: z.boolean(),
    text: z.string().trim().max(500).optional(),
  }),
  z.object({
    action: z.literal("answer_question"),
    id: id60,
    text: z.string().trim().min(1).max(500),
  }),
  // Clinician actions on a report.
  z.object({ action: z.literal("ack_alert"), id: id60 }),
  z.object({
    action: z.literal("answer_alert"),
    id: id60,
    text: z.string().trim().min(1).max(500),
    follow_up: z.string().trim().max(120).optional(),
    follow_up_date: day.optional(),
    request_key: uuid.optional(),
  }),
  z.object({ action: z.literal("close_alert"), id: id60, text: z.string().trim().min(1).max(500) }),
  // Coordinator actions on visits and tasks.
  z.object({ action: z.literal("visit_send"), id: id60 }),
  z.object({
    action: z.enum(["visit_confirm", "visit_rebook"]),
    id: id60,
    date: day,
    time: z.string().regex(/^\d{2}:\d{2}$/),
    text: z.string().trim().min(1).max(120),
    request_key: uuid.optional(),
    /** Holds this doctor's time, so nobody else can book it. */
    doctor_id: id60.optional(),
  }),
  z.object({
    action: z.literal("visit_decline"),
    id: id60,
    text: z.string().trim().min(1).max(300),
  }),
  z.object({
    action: z.literal("task_call"),
    id: id60,
    result: z.enum(["answered", "no_answer"]),
    text: z.string().trim().max(300).optional(),
  }),
  z.object({ action: z.literal("task_next"), id: id60, date: day }),
  z.object({ action: z.literal("task_done"), id: id60, text: z.string().trim().min(1).max(300) }),
  z.object({ action: z.literal("accept_handover"), id: id60 }),
  // A mother's entries on her own child's record.
  z.object({
    action: z.literal("log_feed"),
    request_key: uuid,
    child_id: id60,
    kind: z.enum(["feed", "wet_nappy"]),
  }),
  z.object({ action: z.literal("mark_milestone"), child_id: id60, milestone: id60 }),
  // The hospital's day. The database checks who may do each one.
  z.object({
    action: z.literal("day_status"),
    id: id60,
    state: z.string().max(20),
    from: z
      .string()
      .regex(/^\d{2}:\d{2}$/)
      .optional(),
    theatre_id: id60.optional(),
    until: z
      .string()
      .regex(/^\d{2}:\d{2}$/)
      .optional(),
    text: z.string().trim().max(200).optional(),
  }),
  z.object({
    action: z.literal("day_offer"),
    id: id60,
    offers: z.array(slotSchema).min(1).max(2),
    text: z.string().trim().max(200),
  }),
  z.object({
    action: z.literal("day_settle"),
    id: id60,
    doctor_id: id60,
    time: z.string().regex(/^\d{2}:\d{2}$/),
    text: z.string().trim().max(200).optional(),
    /** On a call, the care team confirms she was asked the warning signs and has none. */
    signs: z.literal("none").optional(),
  }),
  z.object({
    action: z.literal("day_cover"),
    kind: z.enum(["doctor", "nurse", "partner"]),
    text: z.string().trim().min(2).max(80),
  }),
  z.object({ action: z.literal("day_no_answer"), id: id60 }),
  z.object({
    action: z.literal("day_later"),
    id: id60,
    time: z
      .string()
      .regex(/^\d{2}:\d{2}$/)
      .optional(),
    doctor_id: id60.optional(),
    date: day,
    text: z.string().trim().max(200).optional(),
    signs: z.literal("none"),
  }),
  z.object({
    action: z.literal("day_ask"),
    id: id60,
    text: z.string().trim().min(1).max(200),
    unwell: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("day_decide"),
    id: id60,
    decision: z.enum(["now", "wait"]),
    date: day.optional(),
  }),
  z.object({
    action: z.literal("day_told"),
    id: id60,
    time: z
      .string()
      .regex(/^\d{2}:\d{2}$/)
      .optional(),
    doctor_id: id60.optional(),
  }),
  // Her own visits, booked from the doctors' free times.
  z.object({
    action: z.literal("book_visit"),
    request_key: uuid,
    type: z.enum(["routine visit", "follow-up"]),
    doctor_id: id60,
    date: day,
    time: z.string().regex(/^\d{2}:\d{2}$/),
  }),
  z.object({
    action: z.literal("change_visit"),
    id: id60,
    doctor_id: id60,
    date: day,
    time: z.string().regex(/^\d{2}:\d{2}$/),
  }),
  z.object({
    action: z.literal("drop_visit"),
    id: id60,
    text: z.string().trim().min(1).max(200),
  }),
  // She turned down both times and wants another day. The care team calls her.
  z.object({
    action: z.literal("day_other_day"),
    id: id60,
    text: z.string().trim().min(1).max(200),
  }),
  z.object({
    action: z.literal("day_cancel"),
    id: id60,
    text: z.string().trim().min(1).max(200),
  }),
  // Care coordinator: today's visit sheet, checked first, then saved in parts. See src/domain/day-import.ts.
  z.object({ action: z.literal("day_import_check"), rows: importRows }),
  z.object({ action: z.literal("day_import"), rows: importRows }),
  z.object({
    action: z.literal("stay_save"),
    patient_id: id60,
    plan: z.enum(["here", "unsure", "elsewhere"]),
    text: z.string().trim().max(200).optional(),
    estimate_given: z.boolean().optional(),
    after_birth: z.enum(["not_asked", "here", "elsewhere"]).optional(),
  }),
  // Clinician: record a birth for an assigned patient.
  z.object({
    action: z.literal("record_birth"),
    request_key: uuid,
    patient_id: id60,
    date: day,
    type: z.enum(["vaginal", "caesarean", "unspecified"]),
    outcome: z.enum(["live_birth", "loss"]),
    babies: z.enum(["1", "2", "3"]),
  }),
]);
export type CareWrite = z.infer<typeof careWriteSchema>;

export const impactSchema = z.object({
  steps_due: z.number(),
  steps_on_time: z.number(),
  steps_removed: z.number(),
  mothers_planned: z.number(),
  mothers_overdue: z.number(),
  mothers_counted: z.number(),
  mothers_current: z.number(),
  mothers_behind_late: z.number(),
  mothers_no_plan: z.number(),
  exits_referred: z.number(),
  exits_loss: z.number(),
  urgent_count: z.number(),
  urgent_median_minutes: z.number().nullable(),
  tasks_open: z.number(),
  tasks_overdue: z.number(),
  visits_total: z.number(),
  visits_waiting: z.number(),
  registered: z.number(),
  four_visits: z.number(),
  delivery_booked: z.number(),
  delivered_here: z.number(),
  checked_after: z.number(),
  baby_vaccines_here: z.number(),
  left_reasons: z.record(z.number()),
  day_visits: z.number(),
  day_moved: z.number(),
  day_affected: z.number(),
  plans_known: z.number(),
  plans_total: z.number(),
  urgent_minutes: z.number(),
});
export type Impact = z.infer<typeof impactSchema>;
