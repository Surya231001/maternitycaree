import { z } from "zod";

export const CARE_NAME = "CARE Companion";
export const CARE_ROLES = ["patient", "caregiver", "clinician", "coordinator", "admin"] as const;
export const roleLabel = {
  patient: "Patient",
  caregiver: "Caregiver",
  clinician: "Clinician",
  coordinator: "Coordinator",
  admin: "Admin",
} as const;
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
  urgent_count: z.number(),
  urgent_median_minutes: z.number().nullable(),
  tasks_open: z.number(),
  tasks_overdue: z.number(),
  visits_total: z.number(),
  visits_waiting: z.number(),
});
export type Impact = z.infer<typeof impactSchema>;
