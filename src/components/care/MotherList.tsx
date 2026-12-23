import { useState } from "react";
import { field, type Day, type DayVisit } from "@/domain/care-foundation";
import { formatDay, formatTime, istDate, upcomingVisits, type CareRow } from "@/domain/care-view";
import { motherRisk, type ReadingKind } from "@/domain/care-health";
import { clock, seenToday, todayLine } from "@/domain/ops";
import { AT, useStory } from "@/lib/story";
import { useCare } from "./space";
import { EmptyNote, Pill, Section } from "./bits";
import { ActionDialog, type ActionSpec } from "./ActionDialog";

/*
 * Requirement: after a check-up, nobody has to work out who is high risk. Fixed rules sort every mother
 * and give the reason, so the doctor starts at the top.
 */
export function MotherList({
  mothers,
  stage,
  onOpen,
}: {
  mothers: { id: string; name: string }[];
  stage: (id: string) => string;
  onOpen?: (id: string) => void;
}) {
  const { space: s, change } = useCare();
  const guided = useStory() === AT.check;
  const [spec, setSpec] = useState<ActionSpec | null>(null);
  const today = s.today || istDate(new Date());

  const list = mothers.map((m) => {
    const pregnancy = s.pregnancies.find((p) => field(p, "patient_id") === m.id);
    const onDay = s.day.visits.find((v) => v.patient_id === m.id);
    const here = upcomingVisits(s.appointments, today).find(
      (v) =>
        field(v, "patient_id") === m.id &&
        !field(v, "child_id") &&
        field(v, "status") === "confirmed" &&
        istDate(field(v, "confirmed_for")) === today,
    );
    return {
      ...m,
      // Routine sorting stops after a loss.
      paused: field(pregnancy ?? {}, "status") === "loss",
      here: onDay ? seenToday(s.day, onDay) : !!here,
      visit: visitText(
        s.day,
        onDay,
        here,
        s.appointments.filter((v) => field(v, "patient_id") === m.id && !field(v, "child_id")),
        today,
      ),
      wrote: field(
        s.queue
          .filter(
            (a) =>
              field(a, "patient_id") === m.id &&
              field(a, "note") &&
              istDate(field(a, "created_at")) === today,
          )
          .at(-1) ?? {},
        "note",
      ),
      reasons: motherRisk({
        readings: s.readings.filter((r) => field(r, "patient_id") === m.id),
        rules: s.reading_rules,
        facts: s.health_facts.find((f) => field(f, "patient_id") === m.id),
        pregnant: field(pregnancy ?? {}, "status") === "active",
      }),
    };
  });
  type Mother = (typeof list)[number];
  /** What the hospital's rules add for this risk. The doctor still decides, in her record. */
  const care = (code: string) => {
    const steps = s.risks.find((r) => field(r, "code") === code)?.["steps"];
    return Array.isArray(steps)
      ? steps.slice(0, 2).join("; ").toLowerCase().replace(" with your doctor", "")
      : "";
  };

  const checkUp = (m: Mother): ActionSpec => {
    const example = guided && m.id === "ritu";
    return {
      title: `Check-up for ${m.name}`,
      description: "Fill in what was measured. Leave the rest empty.",
      submit: "Save",
      fields: [
        {
          name: "blood_pressure",
          label: "Blood pressure, for example 120/80",
          type: "text",
          initial: example ? "118/76" : "",
        },
        {
          name: "haemoglobin",
          label: "Haemoglobin (g/dL)",
          type: "text",
          initial: example ? "9.4" : "",
        },
        { name: "glucose_2h", label: "2-hour sugar test (mg/dL)", type: "text" },
        {
          name: "urine_protein",
          label: "Protein in urine",
          type: "select",
          initial: example ? "0" : "",
          options: [
            { value: "0", label: "None" },
            ...["1", "2", "3", "4"].map((value) => ({ value, label: `${value}+` })),
          ],
        },
        { name: "weight", label: "Weight (kg)", type: "text", initial: example ? "72.3" : "" },
      ],
      check: (v) => {
        const text = (name: string) => (v[name] ?? "").trim();
        if (
          Object.keys(LIMITS).every((k) => !text(k)) &&
          !text("blood_pressure") &&
          !v["urine_protein"]
        )
          return "Fill in at least one result.";
        if (text("blood_pressure")) {
          const [, a, b] = /^(\d{2,3})\s*\/\s*(\d{2,3})$/.exec(text("blood_pressure")) ?? [];
          if (!a || !b) return "Write blood pressure as 120/80.";
          if (+a < 60 || +a > 260 || +b < 30 || +b > 160 || +a <= +b)
            return "That blood pressure doesn’t look right. Check it again.";
        }
        for (const [name, [label, low, high]] of Object.entries(LIMITS)) {
          const value = text(name);
          if (value && (!/^\d{1,3}(\.\d{1,2})?$/.test(value) || +value < low || +value > high))
            return `${label} should be a number from ${low} to ${high}.`;
        }
        return undefined;
      },
      run: async (v) => {
        const taken_at = new Date().toISOString();
        for (const kind of KINDS) {
          const value = (v[kind] ?? "").trim();
          if (!value) continue;
          const [systolic = 0, diastolic = 0] = value.split("/").map(Number);
          await change({
            action: "add_reading",
            request_key: crypto.randomUUID(),
            patient_id: m.id,
            kind,
            taken_at,
            ...(kind === "blood_pressure" ? { systolic, diastolic } : { value: Number(value) }),
          });
        }
        if (guided) window.scrollTo({ top: 0 });
      },
    };
  };

  const card = (m: Mother) => (
    <li key={m.id} className="rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h3 className="font-sans text-lg font-semibold">{m.name}</h3>
        <span className="text-muted-foreground">{stage(m.id)}</span>
        {!m.paused && (
          <Pill tone={m.reasons.length > 0 ? "coral" : "teal"}>
            {m.reasons.length > 0 ? "High risk" : "Low risk"}
          </Pill>
        )}
      </div>
      {!m.paused &&
        m.reasons.map((r) => (
          <div key={r.text} className="mt-1">
            <p className="font-semibold">{r.text}</p>
            {care(r.code) && <p>Extra care: {care(r.code)}.</p>}
          </div>
        ))}
      {m.wrote && <p className="mt-1">She wrote today: “{m.wrote}”</p>}
      <p className="mt-1 text-muted-foreground">{m.visit}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {!m.paused && (
          <button
            className={`care-button ${m.here ? "care-button-primary" : "care-button-quiet"}`}
            onClick={() => setSpec(checkUp(m))}
          >
            Add check-up
          </button>
        )}
        {onOpen && (
          <button className="care-button care-button-quiet" onClick={() => onOpen(m.id)}>
            Open record
          </button>
        )}
      </div>
    </li>
  );
  // In the story, the mother being checked stays at the top, so the change is easy to see.
  const here = list.filter((m) => (guided ? m.id === "ritu" : m.here));
  const rest = list.filter((m) => !here.includes(m));
  const groups = [
    { title: guided ? "Here for her visit" : "Visits today", list: here },
    { title: "High risk", list: rest.filter((m) => !m.paused && m.reasons.length > 0) },
    { title: "Low risk", list: rest.filter((m) => !m.paused && m.reasons.length === 0) },
    { title: "Routine care paused", list: rest.filter((m) => m.paused) },
  ].filter((g) => g.list.length > 0);
  return (
    <>
      {groups.length === 0 && <EmptyNote>No mother matches that name.</EmptyNote>}
      {groups.map((g) => (
        <Section key={g.title} title={`${g.title} (${g.list.length})`}>
          <ul className="grid gap-3">{g.list.map(card)}</ul>
        </Section>
      ))}
      <ActionDialog spec={spec} onClose={() => setSpec(null)} />
    </>
  );
}

const KINDS: ReadingKind[] = [
  "blood_pressure",
  "haemoglobin",
  "glucose_2h",
  "urine_protein",
  "weight",
];
/** The same limits the database checks. */
const LIMITS: Record<string, [label: string, low: number, high: number]> = {
  haemoglobin: ["Haemoglobin", 3, 20],
  glucose_2h: ["The sugar test", 40, 500],
  weight: ["Weight", 30, 200],
};
/** One line that always agrees with the hospital's day and the booking list. */
const visitText = (
  day: Day,
  onDay: DayVisit | undefined,
  here: CareRow | undefined,
  all: CareRow[],
  today: string,
): string => {
  const at = (v: CareRow) => clock(formatTime(field(v, "confirmed_for")));
  if (onDay?.state === "later" && onDay.later_on)
    return `Next visit: ${formatDay(onDay.later_on)}${onDay.later_time ? `, ${clock(onDay.later_time)}` : ""}.`;
  if (onDay) return todayLine(day, onDay);
  if (here) return `Here today at ${at(here)} for her ${field(here, "type")}.`;
  const next = upcomingVisits(all, today).find((v) => field(v, "confirmed_for"));
  if (next) return `Next visit: ${formatDay(istDate(field(next, "confirmed_for")))}, ${at(next)}.`;
  if (all.some((v) => ["requested", "sent_to_scheduling"].includes(field(v, "status"))))
    return "Visit asked for. The care team hasn’t confirmed it yet.";
  const missed = all.find((v) => field(v, "status") === "missed");
  return missed
    ? `Missed her ${field(missed, "type")}. The care team is calling her.`
    : "No visit booked.";
};
