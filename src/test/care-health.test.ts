import { describe, expect, it } from "vitest";
import type { CareRow, Urgency } from "@/domain/care-view";
import {
  bloodPressureProblem,
  checkUrgency,
  matchReading,
  motherRisk,
  questionsFor,
  questionsForAll,
  readingText,
  suggestRisks,
} from "@/domain/care-health";

const rule = (id: string, kind: string, urgency: string, more: CareRow): CareRow => ({
  id,
  kind,
  urgency,
  stage: kind === "blood_pressure" ? "any" : "pregnancy",
  ...more,
});
const rules = [
  rule("bp-severe", "blood_pressure", "urgent", {
    min_systolic: 160,
    min_diastolic: 110,
    risk_code: "high_bp",
  }),
  rule("bp-high", "blood_pressure", "same_day", {
    min_systolic: 140,
    min_diastolic: 90,
    risk_code: "high_bp",
  }),
  rule("bp-low", "blood_pressure", "same_day", { below_systolic: 90 }),
  rule("hb-mild", "haemoglobin", "routine", {
    min_value: 10,
    below_value: 11,
    risk_code: "anaemia",
  }),
  rule("glucose-high", "glucose_2h", "routine", { min_value: 140, risk_code: "gdm" }),
];
const bp = (systolic: number, diastolic: number, more: CareRow = {}): CareRow => ({
  kind: "blood_pressure",
  systolic,
  diastolic,
  ...more,
});
const id = (r: CareRow | undefined) => r?.["id"];

describe("reading rules", () => {
  it("applies each blood pressure level at its exact limit, on either number", () => {
    expect(matchReading(rules, bp(139, 89), true)).toBeUndefined();
    expect(id(matchReading(rules, bp(140, 70), true))).toBe("bp-high");
    expect(id(matchReading(rules, bp(120, 90), true))).toBe("bp-high");
    expect(id(matchReading(rules, bp(159, 109), true))).toBe("bp-high");
    expect(id(matchReading(rules, bp(160, 80), true))).toBe("bp-severe");
    expect(id(matchReading(rules, bp(130, 110), true))).toBe("bp-severe");
    expect(id(matchReading(rules, bp(89, 55), true))).toBe("bp-low");
  });
  it("uses pregnancy limits only in pregnancy, and accepts numbers sent as text", () => {
    const hb = { kind: "haemoglobin", value: "10.4" };
    expect(id(matchReading(rules, hb, true))).toBe("hb-mild");
    expect(matchReading(rules, hb, false)).toBeUndefined();
    expect(matchReading(rules, { kind: "haemoglobin", value: 11 }, true)).toBeUndefined();
    expect(readingText(hb)).toBe("10.4 g/dL");
  });
  it("rejects swapped, missing or impossible blood pressure numbers", () => {
    expect(bloodPressureProblem("120", "80")).toBeUndefined();
    for (const [a, b] of [
      ["80", "120"],
      ["", "80"],
      ["1200", "80"],
      ["120", "20"],
    ] as const)
      expect(bloodPressureProblem(a, b)).toBeTruthy();
  });
});

const questions: CareRow[] = [
  { id: "a", symptom_code: "x", stage: "any", position: 2, if_yes: "same_day", source: "Draft" },
  { id: "b", symptom_code: "x", stage: "any", position: 1, if_yes: "urgent", source: "FOGSI 2026" },
  {
    id: "c",
    symptom_code: "x",
    stage: "pregnancy",
    position: 3,
    if_yes: "urgent",
    source: "Draft",
  },
];
const decide = (base: Urgency, answers = {}, pressure?: [number, number], symptom = "x") =>
  checkUrgency({
    base,
    symptom,
    questions,
    answers,
    rules,
    pregnant: true,
    pressure: pressure && { systolic: pressure[0], diastolic: pressure[1] },
  }).urgency;

describe("symptom check", () => {
  it("asks questions in order and only for the right stage", () => {
    expect(questionsFor(questions, "x", true).map(id)).toEqual(["b", "a", "c"]);
    expect(questionsFor(questions, "x", false).map(id)).toEqual(["b", "a"]);
  });
  it("raises urgency for yes or not sure", () => {
    expect(decide("routine", { a: "no", b: "no" })).toBe("routine");
    expect(decide("routine", { a: "yes" })).toBe("same_day");
    expect(decide("routine", { b: "yes" })).toBe("urgent");
    expect(decide("routine", { b: "unsure" })).toBe("same_day");
  });
  it("never lowers urgency, whatever the answers or reading", () => {
    expect(decide("urgent", { a: "no", b: "no" }, [118, 74])).toBe("urgent");
    expect(decide("same_day", { a: "no" }, [118, 74])).toBe("same_day");
  });
  it("treats high pressure with a warning symptom as urgent", () => {
    expect(decide("routine", {}, [142, 88])).toBe("same_day");
    expect(decide("routine", {}, [142, 88], "mother-headache")).toBe("urgent");
    expect(decide("routine", {}, [165, 88])).toBe("urgent");
  });
});

describe("more than one symptom", () => {
  it("asks a shared question once and keeps its most serious meaning", () => {
    const q = (id: string, symptom_code: string, if_yes: string) => ({
      id,
      symptom_code,
      stage: "any",
      position: 1,
      question: "Have you fainted?",
      if_yes,
    });
    const all = [q("one", "x", "same_day"), q("two", "y", "urgent")];
    expect(questionsForAll(all, ["x", "y"], true).map(id)).toEqual(["two"]);
  });
  it("treats high pressure as urgent when any of them is a warning sign", () => {
    const both = checkUrgency({
      base: "same_day",
      symptom: "mother-tiredness",
      also: ["mother-headache"],
      questions: [],
      answers: {},
      rules,
      pregnant: true,
      pressure: { systolic: 142, diastolic: 88 },
    });
    expect(both.urgency).toBe("urgent");
  });
});

describe("risk suggestions", () => {
  const today = "2026-12-22";
  const base = { rules, facts: undefined, changes: [], today };
  const at = (day: string) => ({ taken_at: `${day}T05:00:00Z` });
  it("raises a recent high pressure even when a later one is lower, but not an old one", () => {
    const later = bp(120, 78, at("2026-12-21"));
    expect(
      suggestRisks({ ...base, readings: [later, bp(150, 95, at("2026-12-15"))] }).map(
        (x) => x.code,
      ),
    ).toEqual(["high_bp"]);
    expect(suggestRisks({ ...base, readings: [later, bp(150, 95, at("2026-10-15"))] })).toEqual([]);
  });
  it("uses only the latest haemoglobin and stops once someone has acted", () => {
    const readings = [
      { kind: "haemoglobin", value: 11.5, ...at("2026-12-20") },
      { kind: "haemoglobin", value: 10.2, ...at("2026-10-20") },
      { kind: "glucose_2h", value: 162, ...at("2026-12-12") },
    ];
    expect(suggestRisks({ ...base, readings }).map((x) => x.code)).toEqual(["gdm"]);
    const changes = [{ risk_code: "gdm", status: "proposed" }];
    expect(suggestRisks({ ...base, readings, changes })).toEqual([]);
  });
});

describe("risk level", () => {
  const rule = (id: string, more: object) => ({
    id,
    stage: "any",
    see_today: true,
    urgency: "routine",
    ...more,
  });
  const rules = [
    rule("hb-moderate", {
      kind: "haemoglobin",
      level: "Moderate anaemia",
      min_value: 7,
      below_value: 10,
    }),
    rule("hb-mild", {
      kind: "haemoglobin",
      level: "Mild anaemia",
      min_value: 10,
      below_value: 11,
      see_today: false,
    }),
    rule("bp-high", {
      kind: "blood_pressure",
      level: "High",
      min_systolic: 140,
      min_diastolic: 90,
    }),
  ];
  const hb = (value: number, day: string) => ({
    kind: "haemoglobin",
    value,
    taken_at: `2026-12-${day}T04:00:00Z`,
    source: "lab",
  });
  const risk = (readings: object[], history = "First pregnancy") =>
    motherRisk({
      readings: readings as never,
      rules: rules as never,
      facts: { history },
      pregnant: true,
    }).map((r) => r.text);
  it("gives the reason, uses the latest result, and leaves mild anaemia as low risk", () => {
    expect(risk([hb(8.9, "20")])).toEqual(["Moderate anaemia: 8.9 g/dL"]);
    expect(risk([hb(8.9, "20"), hb(11.5, "23")])).toEqual([]);
    expect(risk([hb(10.6, "20")])).toEqual([]);
    expect(
      risk([
        {
          kind: "blood_pressure",
          systolic: 156,
          diastolic: 102,
          taken_at: "2026-12-23T04:00:00Z",
          source: "home",
        },
      ]),
    ).toEqual(["High blood pressure: 156/102, measured at home"]);
    expect(risk([], "Caesarean birth in 2023")).toEqual(["Caesarean birth in 2023"]);
  });
});
