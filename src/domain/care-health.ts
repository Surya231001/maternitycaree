/**
 * Health record rules. Pure functions: the same fixed, Draft rules the database applies, held in the
 * page so advice shows at once and without a connection. Answers and readings only ever raise urgency.
 */
import { daysBetween, higherUrgency, istDate, type CareRow, type Urgency } from "./care-view";

export type ReadingKind =
  "blood_pressure" | "haemoglobin" | "glucose_2h" | "weight" | "urine_protein";
export type Answer = "yes" | "no" | "unsure";
export type BloodPressure = { systolic: number; diastolic: number };

const str = (row: CareRow | undefined, name: string) =>
  row && typeof row[name] === "string" ? (row[name] as string) : "";
/** The API may send numeric columns as numbers or text. */
export const numeric = (row: CareRow | undefined, name: string): number | null => {
  const raw = row?.[name];
  if (raw === null || raw === undefined || raw === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
};

export const KIND: Record<ReadingKind, { label: string; unit: string }> = {
  blood_pressure: { label: "Blood pressure", unit: "mmHg" },
  haemoglobin: { label: "Haemoglobin", unit: "g/dL" },
  glucose_2h: { label: "2-hour sugar test", unit: "mg/dL" },
  weight: { label: "Weight", unit: "kg" },
  urine_protein: { label: "Protein in urine", unit: "" },
};
export const SOURCE_LABEL: Record<string, string> = {
  home: "measured at home",
  clinic: "clinic",
  lab: "lab",
};
export const kindOf = (row: CareRow) => str(row, "kind") as ReadingKind;
export const readingText = (row: CareRow): string => {
  const kind = kindOf(row);
  if (kind === "blood_pressure") return `${numeric(row, "systolic")}/${numeric(row, "diastolic")}`;
  const value = numeric(row, "value") ?? 0;
  if (kind === "urine_protein") return value === 0 ? "None" : `${value}+`;
  return `${value}${KIND[kind].unit ? ` ${KIND[kind].unit}` : ""}`;
};

const RANK: Record<string, number> = { urgent: 0, same_day: 1, routine: 2 };
/** The most urgent rule a reading meets, or undefined when it meets none. */
export const matchReading = (
  rules: CareRow[],
  reading: CareRow,
  pregnant: boolean,
): CareRow | undefined => {
  const systolic = numeric(reading, "systolic");
  const diastolic = numeric(reading, "diastolic");
  const value = numeric(reading, "value");
  const met = rules.filter((rule) => {
    if (str(rule, "kind") !== str(reading, "kind")) return false;
    if (str(rule, "stage") !== "any" && !pregnant) return false;
    if (kindOf(reading) === "blood_pressure") {
      const [high, low, below] = [
        numeric(rule, "min_systolic"),
        numeric(rule, "min_diastolic"),
        numeric(rule, "below_systolic"),
      ];
      return (
        (high !== null && systolic !== null && systolic >= high) ||
        (low !== null && diastolic !== null && diastolic >= low) ||
        (below !== null && systolic !== null && systolic < below)
      );
    }
    const min = numeric(rule, "min_value");
    const under = numeric(rule, "below_value");
    return value !== null && (min === null || value >= min) && (under === null || value < under);
  });
  return met.sort(
    (a, b) =>
      (RANK[str(a, "urgency")] ?? 3) - (RANK[str(b, "urgency")] ?? 3) ||
      str(a, "id").localeCompare(str(b, "id")),
  )[0];
};

/** Why typed blood pressure can't be used, or undefined when it can. */
export const bloodPressureProblem = (systolic: string, diastolic: string): string | undefined => {
  if (!/^\d{2,3}$/.test(systolic.trim()) || !/^\d{2,3}$/.test(diastolic.trim()))
    return "Enter both numbers from the screen of the machine.";
  const [s, d] = [Number(systolic), Number(diastolic)];
  if (s < 60 || s > 260 || d < 30 || d > 160 || s <= d)
    return "These numbers don’t look right. The top number is the larger one. Check and try again.";
  return undefined;
};

export const questionsFor = (questions: CareRow[], symptom: string, pregnant: boolean): CareRow[] =>
  questions
    .filter((q) => str(q, "symptom_code") === symptom && (str(q, "stage") === "any" || pregnant))
    .sort((a, b) => (numeric(a, "position") ?? 0) - (numeric(b, "position") ?? 0));
/** Questions for everything she ticked. The same question is asked once, keeping its most serious meaning. */
export const questionsForAll = (
  questions: CareRow[],
  symptoms: string[],
  pregnant: boolean,
): CareRow[] => {
  const asked = new Map<string, CareRow>();
  for (const q of symptoms.flatMap((x) => questionsFor(questions, x, pregnant))) {
    const before = asked.get(str(q, "question"));
    if (!before || (RANK[str(q, "if_yes")] ?? 3) < (RANK[str(before, "if_yes")] ?? 3))
      asked.set(str(q, "question"), q);
  }
  return [...asked.values()];
};

/** Symptoms where a blood pressure reading helps the care team most. */
const ASK_BLOOD_PRESSURE = new Set([
  "mother-headache",
  "mother-vision_changes",
  "mother-sudden_swelling_of_face_or_hands",
  "mother-belly_pain",
  "mother-heartburn",
  "mother-nausea",
  "mother-constant_vomiting",
  "mother-trouble_breathing",
  "mother-baby_moving_less",
  "mother-dizziness",
]);
export const asksBloodPressure = (symptom: string) => ASK_BLOOD_PRESSURE.has(symptom);
const WITH_HIGH_PRESSURE = new Set([
  "mother-headache",
  "mother-vision_changes",
  "mother-sudden_swelling_of_face_or_hands",
  "mother-belly_pain",
  "mother-trouble_breathing",
]);

/** Final urgency for a symptom check. Mirrors cc_health in the database. */
export const checkUrgency = (input: {
  base: Urgency;
  symptom: string;
  /** Anything else she ticked. */
  also?: string[];
  questions: CareRow[];
  answers: Record<string, Answer>;
  rules: CareRow[];
  pregnant: boolean;
  pressure?: BloodPressure | undefined;
}): { urgency: Urgency; selfHarm: boolean } => {
  let urgency = input.base;
  const yes = input.questions.filter((q) => input.answers[str(q, "id")] === "yes");
  for (const q of yes) urgency = higherUrgency(urgency, str(q, "if_yes") as Urgency);
  if (Object.values(input.answers).includes("unsure")) urgency = higherUrgency(urgency, "same_day");
  if (input.pressure) {
    const rule = matchReading(
      input.rules,
      { kind: "blood_pressure", ...input.pressure },
      input.pregnant,
    );
    if (rule) urgency = higherUrgency(urgency, str(rule, "urgency") as Urgency);
    const high = input.pressure.systolic >= 140 || input.pressure.diastolic >= 90;
    if (
      high &&
      ([input.symptom, ...(input.also ?? [])].some((x) => WITH_HIGH_PRESSURE.has(x)) ||
        yes.some((q) => str(q, "source") === "FOGSI 2026"))
    )
      urgency = "urgent";
  }
  return { urgency, selfHarm: yes.some((q) => q["self_harm"] === true) };
};

export const readingsOf = (readings: CareRow[], patientId: string, kind?: ReadingKind) =>
  readings
    .filter((r) => str(r, "patient_id") === patientId && (!kind || kindOf(r) === kind))
    .sort((a, b) => str(b, "taken_at").localeCompare(str(a, "taken_at")));

export type Suggestion = { code: string; evidence: string };
/** Risks the record points to that nobody has acted on. A clinician decides; nothing changes by itself. */
export const suggestRisks = (input: {
  readings: CareRow[];
  rules: CareRow[];
  facts: CareRow | undefined;
  changes: CareRow[];
  today: string;
}): Suggestion[] => {
  const found = new Map<string, string>();
  const consider = (reading: CareRow | undefined) => {
    if (!reading) return;
    const code = str(matchReading(input.rules, reading, true), "risk_code");
    if (code && !found.has(code))
      found.set(code, `${KIND[kindOf(reading)].label} ${readingText(reading)}`);
  };
  const latestFirst = [...input.readings].sort((a, b) =>
    str(b, "taken_at").localeCompare(str(a, "taken_at")),
  );
  // One high pressure in two weeks is enough to raise the question, even if a later one was lower.
  latestFirst
    .filter(
      (r) =>
        kindOf(r) === "blood_pressure" &&
        daysBetween(istDate(str(r, "taken_at")), input.today) <= 14,
    )
    .forEach(consider);
  consider(latestFirst.find((r) => kindOf(r) === "haemoglobin"));
  consider(latestFirst.find((r) => kindOf(r) === "glucose_2h"));
  if (/caesarean/i.test(str(input.facts, "history")))
    found.set("previous_caesarean", str(input.facts, "history"));
  const handled = new Set(
    input.changes
      .filter((c) => ["proposed", "approved"].includes(str(c, "status")))
      .map((c) => str(c, "risk_code")),
  );
  return [...found]
    .filter(([code]) => !handled.has(code))
    .map(([code, evidence]) => ({ code, evidence }));
};

/**
 * Why a mother is high risk, or an empty list when nothing on her record says so. Uses the latest result
 * of each kind, so she moves back when it is normal again. Mirrors cc_at_risk in the database.
 */
export const motherRisk = (input: {
  readings: CareRow[];
  rules: CareRow[];
  facts: CareRow | undefined;
  pregnant: boolean;
}): { text: string; code: string }[] => {
  const latest = new Map<string, CareRow>();
  for (const r of input.readings) {
    const before = latest.get(kindOf(r));
    if (!before || str(r, "taken_at") > str(before, "taken_at")) latest.set(kindOf(r), r);
  }
  const reasons = [...latest.values()].flatMap((r) => {
    const rule = matchReading(input.rules, r, input.pregnant);
    if (!rule || rule["see_today"] !== true) return [];
    const level = str(rule, "level");
    const what = /anaemia/i.test(level)
      ? level
      : `${level} ${{ blood_pressure: "blood pressure", glucose_2h: "sugar", haemoglobin: "haemoglobin" }[kindOf(r) as string] ?? KIND[kindOf(r)].label.toLowerCase()}`;
    const home = kindOf(r) === "blood_pressure" && str(r, "source") === "home";
    return [
      {
        text: `${what}: ${readingText(r)}${home ? ", measured at home" : ""}`,
        code: str(rule, "risk_code"),
      },
    ];
  });
  const history = str(input.facts, "history");
  return input.pregnant && /caesarean/i.test(history)
    ? [...reasons, { text: history, code: "previous_caesarean" }]
    : reasons;
};

export const isExtraStep = (step: CareRow) => str(step, "template_code").startsWith("risk-");
