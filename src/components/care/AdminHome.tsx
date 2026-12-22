import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { field, readable, roleLabel } from "@/domain/care-foundation";
import { formatDateTime } from "@/domain/care-view";
import { useCare } from "./space";
import { EmptyNote, Eyebrow, Section } from "./bits";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

const cell = "px-3 py-2 text-left align-top";
export function AdminHome() {
  const { space: s } = useCare();
  const [seeded, setSeeded] = useState(false);
  const name = (id: string) => s.personas.find((p) => p.id === id)?.name ?? "";
  const audit = [...s.audit_log]
    .filter((r) => seeded || field(r, "action") !== "seeded")
    .sort((a, b) => field(b, "occurred_at").localeCompare(field(a, "occurred_at")))
    .slice(0, 60);
  return (
    <>
      <section className="py-7">
        <Eyebrow>Admin · {name(s.activeId)}</Eyebrow>
        <h1 className="mt-3 text-3xl leading-tight sm:text-4xl">Access, consent and audit</h1>
        <p className="mt-3 text-lg text-muted-foreground">Clinical notes are never shown here.</p>
        <Link to="/impact" className="care-button care-button-quiet mt-4">
          Impact totals
        </Link>
      </section>
      <Section title="Access">
        <ul className="grid gap-x-8 divide-y divide-border sm:grid-cols-2">
          {s.personas.map((p) => (
            <li key={p.id} className="flex justify-between gap-3 py-2">
              <span className="font-semibold">{p.name}</span>
              <span className="text-muted-foreground">{roleLabel[p.role]}</span>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Consent">
        <ul className="divide-y divide-border">
          {s.consents.map((c) => (
            <li key={field(c, "id")} className="py-2">
              {name(field(c, "patient_id"))} → {name(field(c, "grantee_id"))} ·{" "}
              {readable(field(c, "category"))} ·{" "}
              <span className="font-semibold">{readable(field(c, "status"))}</span> · version{" "}
              {String(c["version"])}
            </li>
          ))}
        </ul>
      </Section>
      <Section
        title="Audit trail"
        aside={
          <div className="flex min-h-11 items-center gap-2">
            <Checkbox
              id="show-seeded"
              checked={seeded}
              onCheckedChange={(v) => setSeeded(v === true)}
            />
            <Label htmlFor="show-seeded" className="text-base">
              Show starting records
            </Label>
          </div>
        }
      >
        {audit.length === 0 ? (
          <EmptyNote>No changes yet. Actions by any role appear here.</EmptyNote>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead className="border-b border-border text-sm text-muted-foreground">
                <tr>
                  <th className={cell}>Who</th>
                  <th className={cell}>Did what</th>
                  <th className={cell}>Record</th>
                  <th className={cell}>When</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {audit.map((r) => (
                  <tr key={field(r, "id")}>
                    <td className={cell}>{name(field(r, "actor_id")) || "System"}</td>
                    <td className={cell}>{readable(field(r, "action"))}</td>
                    <td className={cell}>
                      {readable(field(r, "entity"))} · {field(r, "entity_id")}
                    </td>
                    <td className={cell}>{formatDateTime(field(r, "occurred_at"))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
      <Section title="Safety rule versions">
        <p className="mb-3 text-muted-foreground">
          All {s.rules.length} rules run in this demo. Each is Draft and needs clinical approval
          before real use.
        </p>
        <div className="max-h-96 overflow-auto rounded-2xl border border-border">
          <table className="w-full min-w-[640px]">
            <thead className="border-b border-border text-sm text-muted-foreground">
              <tr>
                <th className={cell}>Symptom</th>
                <th className={cell}>For</th>
                <th className={cell}>Severity</th>
                <th className={cell}>Urgency</th>
                <th className={cell}>Version</th>
                <th className={cell}>Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {s.rules.map((r) => (
                <tr key={field(r, "id")}>
                  <td className={cell}>{field(r, "symptom")}</td>
                  <td className={cell}>{field(r, "population")}</td>
                  <td className={cell}>{field(r, "severity").replace(",", ", ")}</td>
                  <td className={cell}>{readable(field(r, "urgency"))}</td>
                  <td className={cell}>{String(r["version"])}</td>
                  <td className={cell}>{field(r, "review_status")}, needs clinical approval</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
      <Section title="Reading rules and follow-up questions">
        <p className="mb-3 text-muted-foreground">
          {s.reading_rules.length} reading rules and {s.symptom_questions.length} questions run in
          this demo. All are Draft. Those marked “no guideline cited” need the closest review.
        </p>
        <div className="max-h-96 overflow-auto rounded-2xl border border-border">
          <table className="w-full min-w-[640px]">
            <thead className="border-b border-border text-sm text-muted-foreground">
              <tr>
                <th className={cell}>Rule or question</th>
                <th className={cell}>Raises to</th>
                <th className={cell}>Source</th>
                <th className={cell}>Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {s.reading_rules.map((r) => (
                <tr key={field(r, "id")}>
                  <td className={cell}>
                    {readable(field(r, "kind"))}: {field(r, "level").toLowerCase()}
                  </td>
                  <td className={cell}>{readable(field(r, "urgency"))}</td>
                  <td className={cell}>
                    {field(r, "source_url") ? (
                      <a
                        className="text-primary underline"
                        href={field(r, "source_url")}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {field(r, "source")}
                      </a>
                    ) : (
                      field(r, "source")
                    )}
                  </td>
                  <td className={cell}>{field(r, "review_status")}</td>
                </tr>
              ))}
              {s.symptom_questions.map((q) => (
                <tr key={field(q, "id")}>
                  <td className={cell}>{field(q, "question")}</td>
                  <td className={cell}>{readable(field(q, "if_yes"))}</td>
                  <td className={cell}>{field(q, "source")}</td>
                  <td className={cell}>{field(q, "review_status")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
      <Section title="Content review status">
        <div className="max-h-96 overflow-auto rounded-2xl border border-border">
          <table className="w-full min-w-[560px]">
            <thead className="border-b border-border text-sm text-muted-foreground">
              <tr>
                <th className={cell}>Type</th>
                <th className={cell}>Title</th>
                <th className={cell}>Version</th>
                <th className={cell}>Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {s.content.map((r) => (
                <tr key={field(r, "kind") + field(r, "id")}>
                  <td className={cell}>{field(r, "kind")}</td>
                  <td className={cell}>{field(r, "title")}</td>
                  <td className={cell}>{String(r["version"])}</td>
                  <td className={cell}>{field(r, "review_status")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </>
  );
}
