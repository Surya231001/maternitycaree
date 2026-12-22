import { describe, expect, it } from "vitest";
import { careSpaceSchema, entryPersona, foundationSummary } from "@/domain/care-foundation";
import counts from "../../db/seed-counts.json";
const space = (role: string, activeId = "asha") =>
  careSpaceSchema.parse({
    activeId,
    role,
    expiresAt: "2026-12-29T00:00:00Z",
    personas: [{ id: "asha", name: "Asha Rao", role: "patient" }],
    counts: {},
    clinic: {},
    profiles: [],
    pregnancies: [],
    children: [],
    care_plans: [],
    care_steps: [],
    appointments: [],
    symptom_reports: [],
    alerts: [],
    tasks: [],
    consents: [],
    audit_log: [],
  });
describe("CARE Companion foundation", () => {
  it("accepts only the fifteen Part 2 personas, including old entry links", () => {
    expect(entryPersona("p-asha")).toBe("asha");
    expect(entryPersona("anita")).toBe("anita");
    expect(entryPersona("outside-person")).toBeUndefined();
  });
  it("does not accept an unsupported role", () => {
    expect(() => space("security_admin")).toThrow();
  });
  it("rejects an active identity that disagrees with its role", () => {
    expect(() => foundationSummary(space("admin"))).toThrow("Visitor profile is invalid");
  });
  it("uses Part 2 identity and event totals", () => {
    expect(counts.profiles).toBe(15);
    expect(counts.pregnancies).toBe(9);
    expect(counts.children).toBe(3);
    expect(counts.appointments).toBe(8);
    expect(counts.symptom_reports).toBe(6);
    expect(counts.tasks).toBe(7);
    expect(counts.articles).toBe(12);
  });
  it("does not invent feeding or milestone observations", () => {
    expect(counts.feeding_logs).toBe(0);
    expect(counts.milestone_observations).toBe(0);
    expect(counts.results).toBe(0);
  });
});
