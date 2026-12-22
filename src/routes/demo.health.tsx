import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { field } from "@/domain/care-foundation";
import { GUIDANCE, type CareRow, type Urgency } from "@/domain/care-view";
import { bloodPressureProblem, matchReading, readingsOf } from "@/domain/care-health";
import { demoHead } from "@/lib/demo-head";
import { cn } from "@/lib/utils";
import { CareHelp } from "@/components/CareHelp";
import { PatientOnly } from "@/components/care/PatientOnly";
import { SAVE_ERROR, useCare } from "@/components/care/space";
import { Eyebrow, Section } from "@/components/care/bits";
import {
  HealthFacts,
  LatestReadings,
  ReadingsTable,
  isPregnant,
} from "@/components/care/HealthRecord";
import { PressureChart } from "@/components/care/PressureChart";
import { PressureFields } from "@/components/care/PressureFields";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/demo/health")({
  head: demoHead("Your health", "Your readings, what they mean and your history."),
  component: () => (
    <PatientOnly>
      <Health />
    </PatientOnly>
  ),
});

type Kind = "blood_pressure" | "weight";
type Sent = "sending" | "saved" | "offline";

function Health() {
  const { space: s, change } = useCare();
  const pregnant = isPregnant(s, s.activeId);
  const [kind, setKind] = useState<Kind>("blood_pressure");
  const [systolic, setSystolic] = useState("");
  const [diastolic, setDiastolic] = useState("");
  const [weight, setWeight] = useState("");
  const [problem, setProblem] = useState("");
  const [saved, setSaved] = useState<{ reading: CareRow; rule: CareRow | undefined } | null>(null);
  const [sent, setSent] = useState<Sent>("sending");
  const [entry, setEntry] = useState<Parameters<typeof change>[0] | null>(null);
  const pressures = readingsOf(s.readings, s.activeId, "blood_pressure");

  const send = async (data: Parameters<typeof change>[0]) => {
    setSent("sending");
    try {
      await change(data);
      setSent("saved");
    } catch {
      setSent("offline");
    }
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const issue =
      kind === "blood_pressure"
        ? bloodPressureProblem(systolic, diastolic)
        : !(Number(weight) >= 30 && Number(weight) <= 200)
          ? "Enter your weight in kilograms."
          : undefined;
    setProblem(issue ?? "");
    if (issue) return;
    const values =
      kind === "blood_pressure"
        ? { systolic: Number(systolic), diastolic: Number(diastolic) }
        : { value: Number(weight) };
    const reading = { kind, ...values };
    // Advice first, from the rules already in the page. Saving happens after.
    setSaved({ reading, rule: matchReading(s.reading_rules, reading, pregnant) });
    const data = {
      action: "add_reading" as const,
      request_key: crypto.randomUUID(),
      taken_at: new Date().toISOString(),
      kind,
      ...values,
    };
    setEntry(data);
    void send(data);
  };
  const again = () => {
    setSaved(null);
    setSystolic("");
    setDiastolic("");
    setWeight("");
  };

  const urgency = saved?.rule ? (field(saved.rule, "urgency") as Urgency) : undefined;
  const advice = urgency && urgency !== "routine" ? GUIDANCE[urgency] : undefined;
  return (
    <>
      <section className="py-7">
        <Eyebrow>Health</Eyebrow>
        <h1 className="mt-3 text-3xl leading-tight sm:text-4xl">Your health record</h1>
        <p className="mt-3 text-lg text-muted-foreground">
          Only you and your care team can see this.
        </p>
        {s.plan_changes.map((c) => (
          <p key={field(c, "id")} className="mt-4 rounded-2xl bg-accent p-4 text-accent-foreground">
            <span className="font-semibold">{field(c, "label")}. </span>
            {field(c, "patient_text")}
          </p>
        ))}
      </section>

      <Section title="Add a reading">
        {saved ? (
          <div>
            <div
              role="alert"
              className={cn(
                "rounded-2xl p-6",
                urgency === "urgent"
                  ? "bg-destructive text-destructive-foreground"
                  : "bg-secondary",
              )}
            >
              <h3 className="text-2xl">
                {saved.rule
                  ? field(saved.rule, "title")
                  : kind === "blood_pressure"
                    ? "This reading is below 140/90."
                    : "Your weight is added."}
              </h3>
              {saved.rule && <p className="mt-2 text-lg">{field(saved.rule, "body")}</p>}
              {advice && (
                <p className="mt-3 text-lg font-semibold">
                  {advice.title} {advice.body}
                </p>
              )}
              {!saved.rule && kind === "blood_pressure" && (
                <p className="mt-2 text-lg">
                  If you feel unwell, tell us how you feel, whatever the number says.
                </p>
              )}
            </div>
            {advice && (
              <div className="mt-4">
                <CareHelp />
              </div>
            )}
            <div role="status" className="mt-4">
              {sent === "sending" && "Saving your reading…"}
              {sent === "saved" &&
                (advice
                  ? "Saved. Your care team has a report about this reading."
                  : "Saved to your record.")}
              {sent === "offline" && (
                <>
                  <p className="font-semibold">{GUIDANCE.offline.title}</p>
                  <p>{advice ? GUIDANCE.offline.body : SAVE_ERROR}</p>
                  <button
                    className="care-button care-button-quiet mt-3"
                    onClick={() => entry && void send(entry)}
                  >
                    Try sending again
                  </button>
                </>
              )}
            </div>
            <button className="care-button care-button-quiet mt-4" onClick={again}>
              Add another reading
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="grid max-w-xl gap-4" noValidate>
            <div role="group" aria-label="What are you adding?" className="flex flex-wrap gap-2">
              {(
                [
                  ["blood_pressure", "Blood pressure"],
                  ["weight", "Weight"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={kind === value}
                  className={cn(
                    "care-button",
                    kind === value ? "bg-secondary text-primary" : "care-button-quiet",
                  )}
                  onClick={() => {
                    setKind(value);
                    setProblem("");
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            {kind === "blood_pressure" ? (
              <PressureFields
                systolic={systolic}
                diastolic={diastolic}
                onSystolic={setSystolic}
                onDiastolic={setDiastolic}
              />
            ) : (
              <div className="grid gap-2">
                <Label htmlFor="weight" className="text-base">
                  Weight in kg
                </Label>
                <Input
                  id="weight"
                  inputMode="decimal"
                  className="min-h-11 max-w-40 bg-card text-base"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                />
              </div>
            )}
            {problem && (
              <p role="alert" className="text-destructive">
                {problem}
              </p>
            )}
            <div>
              <button type="submit" className="care-button care-button-primary min-h-14 px-7">
                Save reading
              </button>
            </div>
          </form>
        )}
      </Section>

      <Section title="Your latest results">
        <LatestReadings space={s} patientId={s.activeId} plain />
      </Section>
      {pressures.length > 1 && (
        <Section title="Blood pressure over time">
          <PressureChart readings={pressures} />
          <ReadingsTable space={s} patientId={s.activeId} />
        </Section>
      )}
      <Section title="Your history">
        <HealthFacts space={s} patientId={s.activeId} />
        <p className="mt-4 text-muted-foreground">
          Something missing or wrong? Tell your care team at your next visit.
        </p>
      </Section>
    </>
  );
}
