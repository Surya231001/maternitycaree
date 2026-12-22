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
