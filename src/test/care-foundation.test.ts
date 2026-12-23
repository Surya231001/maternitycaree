import { describe, expect, it } from "vitest";
import {
  careSpaceSchema,
  careWriteSchema,
  entryPersona,
  foundationSummary,
} from "@/domain/care-foundation";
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

describe("importing today's visit sheet", () => {
  const key = "0f8b6a52-3c1e-4f7a-9d2b-5e6f7a8b9c0d:2";
  const r = {
    key,
    time: "09:30",
    name: "Kamala Shetty",
    phone: "90000 00004",
    kind: "30-week visit",
    doctor_id: "doc-kiran",
  };
  it("accepts a check and a save of a few rows", () => {
    expect(careWriteSchema.safeParse({ action: "day_import_check", rows: [r] }).success).toBe(true);
    expect(
      careWriteSchema.safeParse({
        action: "day_import",
        rows: [{ ...r, who: "p:ritu", change: true }],
      }).success,
    ).toBe(true);
    expect(
      careWriteSchema.safeParse({ action: "day_import", rows: [{ ...r, who: "new" }] }).success,
    ).toBe(true);
  });
  it.each([
    ["no rows", []],
    [
      "more than 80 rows",
      Array.from({ length: 81 }, (_, i) => ({ ...r, key: `${key.slice(0, 36)}:${i}` })),
    ],
    ["a time outside the half hours", [{ ...r, time: "08:00" }]],
    ["a key that is not file id and line", [{ ...r, key: "row-2" }]],
    ["a pick that is not a mother or new", [{ ...r, who: "everyone" }]],
    ["a very long name", [{ ...r, name: "x".repeat(81) }]],
  ])("refuses %s", (_, rows) =>
    expect(careWriteSchema.safeParse({ action: "day_import", rows }).success).toBe(false),
  );
  it("keeps the groups from a check and the counts from a save", () => {
    const parsed = careSpaceSchema.parse({
      ...space("coordinator"),
      import: {
        rows: [
          {
            key,
            group: "pick",
            candidates: [{ who: "p:farah", patient_id: "farah", name: "Farah Khan" }],
          },
        ],
      },
      imported: { added: 2, changed: 1, skipped: 3, refused: 1 },
    });
    expect(parsed.import?.rows[0]?.candidates?.[0]?.who).toBe("p:farah");
    expect(parsed.imported).toEqual({ added: 2, changed: 1, skipped: 3, refused: 1 });
  });
});
