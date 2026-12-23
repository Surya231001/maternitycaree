import { useState } from "react";
import { field } from "@/domain/care-foundation";
import { formatDateTime, formatDay, istDate, waitingLabel, type CareRow } from "@/domain/care-view";
import {
  KIND,
  SOURCE_LABEL,
  matchReading,
  readingText,
  readingsOf,
  suggestRisks,
  type ReadingKind,
} from "@/domain/care-health";
import { useCare } from "./space";
import { Pill, Section } from "./bits";
import { ActionDialog, type ActionSpec } from "./ActionDialog";
import { Flag, HealthFacts, LatestReadings, ReadingsTable, isPregnant } from "./HealthRecord";
import { PressureChart } from "./PressureChart";

const ANSWER = { yes: "Yes", no: "No", unsure: "Not sure" } as const;

/** What a doctor needs beside a report: the answers, the reading sent with it and the last clinic reading. */
export function ReportEvidence({ alert }: { alert: CareRow }) {
  const { space: s } = useCare();
  const patientId = field(alert, "patient_id");
  if (field(alert, "child_id")) return null;
  const check = s.checks.find((c) => c.alert_id === field(alert, "id"));
  const pressures = readingsOf(s.readings, patientId, "blood_pressure");
  const sent = pressures.find((r) => field(r, "id") === check?.reading_id);
  const clinic = pressures.find((r) => field(r, "source") === "clinic");
  // A newer reading logged apart from this report must not be hidden behind an older clinic one.
  const newest = pressures[0];
  const other = newest && newest !== sent && newest !== clinic ? newest : undefined;
  const pregnant = isPregnant(s, patientId);
  const facts = s.health_facts.find((f) => field(f, "patient_id") === patientId);
  const answers = Object.entries(check?.answers ?? {}).flatMap(([id, answer]) => {
    const q = s.symptom_questions.find((x) => field(x, "id") === id);
    return q ? [{ id, answer, label: field(q, "short_label") }] : [];
  });
  const order = { yes: 0, unsure: 1, no: 2 };
  answers.sort((a, b) => order[a.answer] - order[b.answer]);
  const rule = sent && matchReading(s.reading_rules, sent, pregnant);
  const otherRule = other && matchReading(s.reading_rules, other, pregnant);
  return (
    <div className="mt-3 grid gap-3 rounded-xl bg-muted p-3">
      {(sent || other || clinic) && (
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {sent && (
            <p>
              <span className="block text-sm text-muted-foreground">
                Blood pressure, sent with this report
              </span>
              <span className="mr-2 text-xl font-semibold">{readingText(sent)}</span>
              {rule && <Flag rule={rule} />}
            </p>
          )}
          {other && (
            <p>
              <span className="block text-sm text-muted-foreground">
                Latest, {SOURCE_LABEL[field(other, "source")]},{" "}
                {formatDateTime(field(other, "taken_at"))}
              </span>
              <span className="mr-2 text-xl font-semibold">{readingText(other)}</span>
              {otherRule && <Flag rule={otherRule} />}
            </p>
          )}
          {clinic && (
            <p>
              <span className="block text-sm text-muted-foreground">
                Last in clinic, {formatDay(istDate(field(clinic, "taken_at")))}
              </span>
              <span className="text-xl font-semibold">{readingText(clinic)}</span>
            </p>
          )}
        </div>
      )}
      {!pressures.some((r) => field(r, "source") === "home") && (
        <p className="text-muted-foreground">She hasn’t measured her blood pressure at home.</p>
      )}
      {answers.length > 0 ? (
        <ul className="flex flex-wrap gap-x-5 gap-y-1">
          {answers.map((a) => (
            <li key={a.id} className={a.answer === "no" ? "text-muted-foreground" : ""}>
              {a.label}: <span className="font-semibold">{ANSWER[a.answer]}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">No follow-up answers were sent.</p>
      )}
      {facts && (
        <p className="text-sm text-muted-foreground">
          {[
            field(facts, "history"),
            field(facts, "medicines") && `Takes: ${field(facts, "medicines").toLowerCase()}`,
            field(facts, "allergies")
              ? `Allergy: ${field(facts, "allergies")}`
              : "No allergies recorded",
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
    </div>
  );
}

/** Readings, history, risks the record points to, and changes to the plan. */
export function ClinicalPicture({ id, name }: { id: string; name: string }) {
  const { space: s, change } = useCare();
  const [spec, setSpec] = useState<ActionSpec | null>(null);
  const pregnant = isPregnant(s, id);
  const pressures = readingsOf(s.readings, id, "blood_pressure");
  const changes = s.plan_changes.filter((c) => field(c, "patient_id") === id);
  const hasPlan = s.care_plans.some(
    (p) =>
      field(p, "patient_id") === id && !field(p, "child_id") && field(p, "status") === "published",
  );
  const suggestions = pregnant
    ? suggestRisks({
        readings: s.readings.filter((r) => field(r, "patient_id") === id),
        rules: s.reading_rules,
        facts: s.health_facts.find((f) => field(f, "patient_id") === id),
        changes,
        today: s.today,
      })
    : [];
  const risk = (code: string) => s.risks.find((r) => field(r, "code") === code);

  const addReading: ActionSpec = {
    title: "Add a result",
    description: `Saved to ${name}’s record. ${name.split(" ")[0]} can see it.`,
    submit: "Save result",
    fields: [
      {
        name: "kind",
        label: "What",
        type: "select",
        required: true,
        initial: "blood_pressure",
        options: Object.entries(KIND).map(([value, k]) => ({
          value,
          label: `${k.label}${k.unit ? ` (${k.unit})` : ""}`,
        })),
      },
      { name: "result", label: "Result, for example 120/80 or 11.2", type: "text", required: true },
    ],
    check: (v) => {
      const text = (v["result"] ?? "").trim();
      return v["kind"] === "blood_pressure"
        ? /^\d{2,3}\s*\/\s*\d{2,3}$/.test(text)
          ? undefined
          : "Write blood pressure as 120/80."
        : /^\d{1,3}(\.\d{1,2})?$/.test(text)
          ? undefined
          : "Write the result as a number.";
    },
    run: (v) => {
      const kind = (v["kind"] ?? "blood_pressure") as ReadingKind;
      const [a, b] = (v["result"] ?? "").split("/").map((x) => Number(x.trim()));
      return change({
        action: "add_reading",
        request_key: crypto.randomUUID(),
        patient_id: id,
        kind,
        taken_at: new Date().toISOString(),
        ...(kind === "blood_pressure"
          ? { systolic: a ?? 0, diastolic: b ?? 0 }
          : { value: a ?? 0 }),
      });
    },
  };
  const propose = (code: string, evidence: string): ActionSpec => ({
    title: `Add care for ${field(risk(code) ?? {}, "label").toLowerCase()}`,
    description:
      "A second clinician must approve this before the plan changes and the patient sees it.",
    submit: "Send for approval",
    fields: [
      { name: "text", label: "Note for the second clinician", type: "textarea", initial: evidence },
    ],
    run: (v) =>
      change({
        action: "propose_change",
        request_key: crypto.randomUUID(),
        patient_id: id,
        risk_code: code,
        ...(v["text"]?.trim() ? { text: v["text"].trim() } : {}),
      }),
  });

  return (
    <>
      <Section
        title="Health now"
        aside={
          <button className="care-button care-button-quiet" onClick={() => setSpec(addReading)}>
            Add a result
          </button>
        }
      >
        <LatestReadings space={s} patientId={id} />
        {pressures.length > 1 && (
          <div className="mt-6">
            <h3 className="font-sans text-lg font-semibold">Blood pressure over time</h3>
            <PressureChart readings={pressures} />
          </div>
        )}
        <ReadingsTable space={s} patientId={id} />
      </Section>
      <Section title="History">
        <HealthFacts space={s} patientId={id} />
      </Section>
      {(suggestions.length > 0 || changes.length > 0) && (
        <Section title="Risks and extra care">
          <ul className="grid gap-3">
            {suggestions.map(({ code, evidence }) => {
              const r = risk(code);
              if (!r) return null;
              const steps = Array.isArray(r["steps"]) ? r["steps"] : [];
              return (
                <li key={code} className="rounded-2xl border border-border bg-card p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-sans text-lg font-semibold">{field(r, "label")}</h3>
                    <Pill tone="coral">To review</Pill>
                  </div>
                  <p className="mt-1">From the record: {evidence}</p>
                  <p className="mt-2 text-muted-foreground">Would add: {steps.join("; ")}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Source: {field(r, "source")}. Draft rule.
                  </p>
                  {hasPlan ? (
                    <button
                      className="care-button care-button-primary mt-3"
                      onClick={() => setSpec(propose(code, evidence))}
                    >
                      Add to plan
                    </button>
                  ) : (
                    <p className="mt-3">Publish a care plan first.</p>
                  )}
                </li>
              );
            })}
            {changes.map((c) => (
              <PlanChange key={field(c, "id")} change={c} />
            ))}
          </ul>
        </Section>
      )}
      <ActionDialog spec={spec} onClose={() => setSpec(null)} />
    </>
  );
}

/** One proposed change. Only a clinician who didn't propose it can decide. */
export function PlanChange({ change: c, who }: { change: CareRow; who?: string }) {
  const { space: s, change, saving } = useCare();
  const [spec, setSpec] = useState<ActionSpec | null>(null);
  const [failed, setFailed] = useState("");
  const name = (id: string) => s.personas.find((p) => p.id === id)?.name ?? "";
  const waiting = field(c, "status") === "proposed";
  const mine = field(c, "proposed_by") === s.activeId;
  const r = s.risks.find((x) => field(x, "code") === field(c, "risk_code"));
  const steps = r && Array.isArray(r["steps"]) ? r["steps"] : [];
  const approve = async () => {
    setFailed("");
    try {
      await change({ action: "decide_change", id: field(c, "id"), approve: true });
    } catch {
      setFailed("We couldn’t save this. Please try again.");
    }
  };
  return (
    <li className="rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-sans text-lg font-semibold">
          {who ? `${who} · ` : ""}
          {field(c, "label")}
        </h3>
        <Pill tone={waiting ? "coral" : field(c, "status") === "approved" ? "teal" : "quiet"}>
          {waiting
            ? "Waiting for approval"
            : field(c, "status") === "approved"
              ? "Added to plan"
              : "Declined"}
        </Pill>
      </div>
      <p className="mt-1 text-muted-foreground">
        Proposed by {name(field(c, "proposed_by"))}
        {field(c, "decided_by") ? ` · decided by ${name(field(c, "decided_by"))}` : ""}
      </p>
      {field(c, "note") && <p className="mt-2">{field(c, "note")}</p>}
      {waiting && <p className="mt-2 text-muted-foreground">Would add: {steps.join("; ")}</p>}
      {waiting && mine && (
        <p className="mt-2">Another clinician on this care team needs to approve it.</p>
      )}
      {waiting && !mine && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="care-button care-button-primary" disabled={saving} onClick={approve}>
            Approve and add to plan
          </button>
          <button
            className="care-button care-button-quiet"
            onClick={() =>
              setSpec({
                title: "Decline this change",
                description: "The plan stays as it is. Your reason is kept with the proposal.",
                submit: "Decline change",
                fields: [{ name: "text", label: "Reason", type: "textarea", required: true }],
                run: (v) =>
                  change({
                    action: "decide_change",
                    id: field(c, "id"),
                    approve: false,
                    text: v["text"] ?? "",
                  }),
              })
            }
          >
            Decline
          </button>
        </div>
      )}
      {failed && (
        <p role="alert" className="mt-2 text-destructive">
          {failed}
        </p>
      )}
      <ActionDialog spec={spec} onClose={() => setSpec(null)} />
    </li>
  );
}

/** Questions patients saved for their team, oldest first. */
export function PatientQuestions() {
  const { space: s, change } = useCare();
  const [spec, setSpec] = useState<ActionSpec | null>(null);
  const open = s.patient_questions.filter((q) => field(q, "status") === "saved");
  const name = (id: string) => s.personas.find((p) => p.id === id)?.name ?? "";
  if (open.length === 0) return null;
  return (
    <Section title={`Questions, not urgent (${open.length})`}>
      <ul className="grid gap-3">
        {open.map((q) => (
          <li key={field(q, "id")} className="rounded-2xl border border-border bg-card p-4">
            <p className="font-semibold">{name(field(q, "patient_id"))}</p>
            <p className="mt-1 text-lg break-words">{field(q, "question")}</p>
            <p className="text-sm text-muted-foreground">
              Waiting {waitingLabel(field(q, "created_at"), new Date())}
            </p>
            <button
              className="care-button care-button-quiet mt-3"
              onClick={() =>
                setSpec({
                  title: "Answer this question",
                  description: `${name(field(q, "patient_id"))} asked: ${field(q, "question")}`,
                  submit: "Send answer",
                  fields: [{ name: "text", label: "Answer", type: "textarea", required: true }],
                  run: (v) =>
                    change({
                      action: "answer_question",
                      id: field(q, "id"),
                      text: v["text"] ?? "",
                    }),
                })
              }
            >
              Answer
            </button>
          </li>
        ))}
      </ul>
      <ActionDialog spec={spec} onClose={() => setSpec(null)} />
    </Section>
  );
}
