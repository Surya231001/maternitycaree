import type { ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { field, type CareSpace } from "@/domain/care-foundation";
import { formatDay, istDate, type CareRow } from "@/domain/care-view";
import {
  KIND,
  SOURCE_LABEL,
  kindOf,
  matchReading,
  numeric,
  readingText,
  readingsOf,
  type ReadingKind,
} from "@/domain/care-health";
import { cn } from "@/lib/utils";
import { EmptyNote } from "./bits";

export const isPregnant = (s: CareSpace, patientId: string) =>
  s.pregnancies.some(
    (p) => field(p, "patient_id") === patientId && field(p, "status") === "active",
  );

export function Flag({ rule }: { rule: CareRow }) {
  const calm = field(rule, "urgency") === "routine";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-semibold",
        calm ? "bg-accent text-accent-foreground" : "bg-destructive text-destructive-foreground",
      )}
    >
      <TriangleAlert size={14} aria-hidden="true" /> {field(rule, "level")}
    </span>
  );
}

const PLAIN: Partial<Record<ReadingKind, string>> = {
  blood_pressure: "Below 140/90, the level that needs checking.",
  haemoglobin: "11 or above, so not low for pregnancy.",
  glucose_2h: "Below 140, so this test was not high.",
  urine_protein: "No protein was found.",
};

/** The newest reading of each kind, with what it means. */
export function LatestReadings({
  space: s,
  patientId,
  plain = false,
}: {
  space: CareSpace;
  patientId: string;
  /** Adds a plain-language meaning, for the person herself. */
  plain?: boolean;
}) {
  const pregnant = isPregnant(s, patientId);
  const kinds = (Object.keys(KIND) as ReadingKind[]).flatMap((kind) => {
    const [latest, previous] = readingsOf(s.readings, patientId, kind);
    return latest ? [{ kind, latest, previous }] : [];
  });
  if (kinds.length === 0) return <EmptyNote>No readings are recorded yet.</EmptyNote>;
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {kinds.map(({ kind, latest, previous }) => {
        const rule = matchReading(s.reading_rules, latest, pregnant);
        const meaning = rule ? field(rule, "body") : pregnant ? PLAIN[kind] : undefined;
        return (
          <li key={kind} className="rounded-2xl border border-border bg-card p-4">
            <p className="text-muted-foreground">{KIND[kind].label}</p>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-2xl font-semibold">
              {readingText(latest)} {rule && <Flag rule={rule} />}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {formatDay(istDate(field(latest, "taken_at")))} ·{" "}
              {SOURCE_LABEL[field(latest, "source")]}
              {previous && kind !== "urine_protein"
                ? ` · before that ${readingText(previous)}`
                : ""}
            </p>
            {plain && meaning && <p className="mt-2">{meaning}</p>}
          </li>
        );
      })}
    </ul>
  );
}

export function ReadingsTable({ space: s, patientId }: { space: CareSpace; patientId: string }) {
  const pregnant = isPregnant(s, patientId);
  const cell = "px-3 py-2 text-left align-top";
  return (
    <details className="mt-4">
      <summary className="min-h-11 cursor-pointer py-2 font-semibold text-primary">
        Every reading
      </summary>
      <div className="max-h-96 overflow-auto rounded-2xl border border-border bg-card">
        <table className="w-full">
          <thead className="border-b border-border text-sm text-muted-foreground">
            <tr>
              <th className={cell}>Date</th>
              <th className={cell}>What</th>
              <th className={cell}>Result</th>
              <th className={cell}>Where</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {readingsOf(s.readings, patientId).map((r) => {
              const rule = matchReading(s.reading_rules, r, pregnant);
              return (
                <tr key={field(r, "id")}>
                  <td className={cell}>{formatDay(istDate(field(r, "taken_at")))}</td>
                  <td className={cell}>{KIND[kindOf(r)].label}</td>
                  <td className={cell}>
                    <span className="whitespace-nowrap">{readingText(r)}</span>
                    {rule ? ` · ${field(rule, "level")}` : ""}
                  </td>
                  <td className={cell}>{SOURCE_LABEL[field(r, "source")]}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </details>
  );
}

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div>
    <dt className="text-sm text-muted-foreground">{label}</dt>
    <dd className="font-semibold">{children}</dd>
  </div>
);
export function HealthFacts({ space: s, patientId }: { space: CareSpace; patientId: string }) {
  const facts = s.health_facts.find((f) => field(f, "patient_id") === patientId);
  if (!facts) return <EmptyNote>No history is recorded yet.</EmptyNote>;
  const gravida = numeric(facts, "gravida");
  const para = numeric(facts, "para");
  return (
    <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
      <Fact label="Age">{numeric(facts, "age") ?? "Not recorded"}</Fact>
      <Fact label="Blood group">{field(facts, "blood_group") || "Not recorded"}</Fact>
      <Fact label="Pregnancies and births">
        {gravida === null
          ? "Not recorded"
          : `${gravida} ${gravida === 1 ? "pregnancy" : "pregnancies"}, ${para ?? 0} ${para === 1 ? "birth" : "births"}`}
      </Fact>
      <Fact label="History">{field(facts, "history") || "Nothing recorded"}</Fact>
      <Fact label="Medicines">{field(facts, "medicines") || "None recorded"}</Fact>
      <Fact label="Allergies">{field(facts, "allergies") || "None recorded"}</Fact>
    </dl>
  );
}
