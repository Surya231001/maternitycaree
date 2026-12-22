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
]);
export type CareWrite = z.infer<typeof careWriteSchema>;
