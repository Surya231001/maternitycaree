import { useState } from "react";
import { field } from "@/domain/care-foundation";
import { formatDay, istDate, pregnancyWeeks } from "@/domain/care-view";
import {
  KIND,
  matchReading,
  readingText,
  readingsOf,
  type ReadingKind,
} from "@/domain/care-health";
import { AT, useStory } from "@/lib/story";
import { useCare } from "./space";
import { Pill } from "./bits";
import { isPregnant } from "./HealthRecord";
import { ActionDialog, type ActionSpec } from "./ActionDialog";

const SHOWN: ReadingKind[] = ["blood_pressure", "haemoglobin", "glucose_2h", "weight"];
function Bar({ label, value, of }: { label: string; value: number; of: number }) {
  return (
    <div>
      <p className="text-lg">{label}</p>
      <div className="mt-1 h-3 rounded-full bg-muted" aria-hidden="true">
        <div
          className="h-3 rounded-full bg-primary"
          style={{ width: `${Math.min(100, (value / Math.max(1, of)) * 100)}%` }}
        />
      </div>
    </div>
  );
}

/** How far along she is, what is done, her latest results, and the numbers only she can add at home. */
export function Progress() {
  const { space: s, change } = useCare();
  const guided = useStory() === AT.home;
  const [spec, setSpec] = useState<ActionSpec | null>(null);
  const today = s.today || istDate(new Date());
  const pregnancy = s.pregnancies.find((p) => field(p, "patient_id") === s.activeId);
  const due = field(pregnancy ?? {}, "due_date");
  const pregnant = isPregnant(s, s.activeId);
  const sure = field(pregnancy ?? {}, "dating_status") === "confirmed";
  const steps = s.care_steps.filter((x) => !field(x, "child_id"));
  const done = steps.filter((x) => field(x, "status") === "done").length;
  const latest = SHOWN.flatMap((kind) => {
    const r = readingsOf(s.readings, s.activeId, kind)[0];
    return r ? [{ kind, r, rule: matchReading(s.reading_rules, r, pregnant) }] : [];
  });
  // A high reading today comes with what to do, in the same words as the hospital's rules.
  const told = latest.find(
    (x) =>
      x.rule &&
      field(x.rule, "urgency") !== "routine" &&
      field(x.r, "source") === "home" &&
      istDate(field(x.r, "taken_at")) === today,
  )?.rule;
  const add: ActionSpec = {
    title: "Add a reading from home",
    description: "Your doctor sees it straight away. If it’s high, you’ll be told what to do.",
    submit: "Save",
    fields: [
      {
        name: "bp",
        label: "Blood pressure, for example 120/80",
        type: "text",
        initial: guided ? "148/96" : "",
      },
      { name: "weight", label: "Weight (kg)", type: "text" },
    ],
    check: (v) => {
      const bp = (v["bp"] ?? "").trim();
      const kg = (v["weight"] ?? "").trim();
      if (!bp && !kg) return "Fill in at least one.";
      if (bp) {
        const [, a, b] = /^(\d{2,3})\s*\/\s*(\d{2,3})$/.exec(bp) ?? [];
        if (!a || !b) return "Write blood pressure as 120/80.";
        if (+a < 60 || +a > 260 || +b < 30 || +b > 160 || +a <= +b)
          return "Those numbers don’t look right. Check the machine and try again.";
      }
      if (kg && (!/^\d{2,3}(\.\d{1,2})?$/.test(kg) || +kg < 30 || +kg > 200))
        return "Enter your weight in kilograms.";
      return undefined;
    },
    run: async (v) => {
      const taken_at = new Date().toISOString();
      const [systolic = 0, diastolic = 0] = (v["bp"] ?? "").split("/").map(Number);
      if (systolic)
        await change({
          action: "add_reading",
          request_key: crypto.randomUUID(),
          kind: "blood_pressure",
          taken_at,
          systolic,
          diastolic,
        });
      if (Number(v["weight"]))
        await change({
          action: "add_reading",
          request_key: crypto.randomUUID(),
          kind: "weight",
          taken_at,
          value: Number(v["weight"]),
        });
      window.scrollTo({ top: 0 });
    },
  };
  return (
    <section
      aria-label="Your progress"
      className="mt-5 grid gap-4 rounded-2xl border border-border bg-card p-5"
    >
      {told && (
        <div role="alert" className="rounded-2xl bg-accent p-4 text-accent-foreground">
          <p className="text-lg font-semibold">{field(told, "title")}</p>
          <p className="mt-1">{field(told, "body")}</p>
          <p className="mt-1 font-semibold">Your doctor has been told.</p>
        </div>
      )}
      {pregnant && due && (
        <Bar
          label={`Week ${pregnancyWeeks(due, today)} of 40${sure ? `. Baby due ${formatDay(due)}` : ""}`}
          value={pregnancyWeeks(due, today)}
          of={40}
        />
      )}
      {steps.length > 0 && (
        <Bar label={`${done} of ${steps.length} care steps done`} value={done} of={steps.length} />
      )}
      {latest.length > 0 && (
        <dl className="divide-y divide-border">
          {latest.map(({ kind, r, rule }) => (
            <div key={kind} className="flex flex-wrap items-center justify-between gap-x-3 py-2">
              <dt>
                {KIND[kind].label}
                <span className="block text-sm text-muted-foreground">
                  {formatDay(istDate(field(r, "taken_at")))}
                  {field(r, "source") === "home" ? ", added by you" : ""}
                </span>
              </dt>
              <dd className="flex items-center gap-2 text-lg font-semibold">
                {readingText(r)}
                {rule && <Pill tone="coral">{field(rule, "level")}</Pill>}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <button
        className={`care-button min-h-12 ${guided ? "care-button-primary" : "care-button-quiet"}`}
        onClick={() => setSpec(add)}
      >
        Add a reading
      </button>
      <ActionDialog spec={spec} onClose={() => setSpec(null)} />
    </section>
  );
}
