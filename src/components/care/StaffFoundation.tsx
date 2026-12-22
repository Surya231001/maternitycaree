import { Check, CalendarDays } from "lucide-react";
import { field, readable, foundationSummary, roleLabel } from "@/domain/care-foundation";
import { formatDay, visitStatus } from "@/domain/care-view";
import { useCare } from "./space";
import { Eyebrow } from "./bits";

const date = (value: string) => formatDay(value);

/** Phase 1 staff view of assigned records. Staff workspaces are rebuilt in a later phase. */
export function StaffFoundation() {
  const { space: s } = useCare();
  const { active } = foundationSummary(s);
  return (
    <>
      <section className="grid gap-8 py-8 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <Eyebrow>{roleLabel[s.role]} · Your care space</Eyebrow>
          <h1 className="mt-3 text-4xl leading-tight">Welcome, {active.name}.</h1>
          <p className="mt-4 text-lg text-muted-foreground">
            Your assigned records are ready. Every concern has an owner.
          </p>
        </div>
        <aside className="rounded-2xl bg-secondary p-6">
          <h2 className="text-xl">Clinic</h2>
          <p className="mt-4 font-semibold">{field(s.clinic, "name")}</p>
          <p className="text-muted-foreground">
            {field(s.clinic, "opening_days")} · {field(s.clinic, "opening_time").slice(0, 5)}–
            {field(s.clinic, "closing_time").slice(0, 5)}
          </p>
        </aside>
      </section>
      {s.care_steps.length > 0 && (
        <section className="border-t border-border py-8">
          <h2 className="text-2xl">Care plan steps</h2>
          <ul className="mt-4 divide-y divide-border">
            {s.care_steps.map((r) => (
              <li
                key={field(r, "id")}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-4"
              >
                <div className="min-w-0">
                  <h3 className="font-sans text-lg">{field(r, "title")}</h3>
                  <p className="mt-1 text-muted-foreground">{field(r, "reason")}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Due {date(field(r, "due_end"))}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-sm text-primary">
                  {field(r, "status") === "done" && <Check size={14} aria-hidden="true" />}
                  {readable(field(r, "status"))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {s.appointments.length > 0 && (
        <section className="border-t border-border py-8">
          <h2 className="text-2xl">Visits</h2>
          <ul className="mt-4 divide-y divide-border">
            {s.appointments.map((r) => (
              <li key={field(r, "id")} className="flex flex-wrap items-center gap-3 py-4">
                <CalendarDays size={20} className="text-primary" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <h3 className="font-sans text-lg">
                    {field(r, "type")} ·{" "}
                    {s.profiles.find((p) => field(p, "id") === field(r, "patient_id"))
                      ? field(
                          s.profiles.find((p) => field(p, "id") === field(r, "patient_id"))!,
                          "full_name",
                        )
                      : ""}
                  </h3>
                  <p className="text-muted-foreground">
                    {date(field(r, "requested_for"))}
                    {field(r, "location") ? " · " + field(r, "location") : ""}
                  </p>
                  <p className="mt-1">{visitStatus(field(r, "status")).label}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {s.tasks.length > 0 && (
        <section className="border-t border-border py-8">
          <h2 className="text-2xl">Follow-up tasks</h2>
          <ul className="mt-4 divide-y divide-border">
            {s.tasks.map((r) => (
              <li key={field(r, "id")} className="py-4">
                <h3 className="font-sans text-lg">{field(r, "title")}</h3>
                <p className="text-muted-foreground">
                  {readable(field(r, "status"))} · Due {date(field(r, "due_at"))}
                </p>
                {field(r, "outcome") && <p>{field(r, "outcome")}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="border-t border-border py-8">
        <h2 className="text-2xl">{s.role === "admin" ? "Access directory" : "Assigned people"}</h2>
        <ul className="mt-4 grid gap-x-8 divide-y divide-border sm:grid-cols-2">
          {s.profiles.map((r) => {
            const persona = s.personas.find((p) => p.id === field(r, "id"));
            return (
              <li key={field(r, "id")} className="py-4">
                <h3 className="font-sans text-lg">{field(r, "full_name")}</h3>
                <p className="text-muted-foreground">{persona ? roleLabel[persona.role] : ""}</p>
              </li>
            );
          })}
        </ul>
      </section>
      {s.role === "admin" && (
        <section className="border-t border-border py-8">
          <h2 className="text-2xl">Audit trail</h2>
          <p className="mt-3">
            {s.audit_log.length} recorded changes. Clinical notes are not included.
          </p>
          <ul className="mt-4 divide-y divide-border">
            {[...s.audit_log]
              .sort((a, b) => field(b, "occurred_at").localeCompare(field(a, "occurred_at")))
              .slice(0, 12)
              .map((r) => (
                <li key={field(r, "id")} className="py-3">
                  {readable(field(r, "action"))} · {readable(field(r, "entity"))} ·{" "}
                  {date(field(r, "occurred_at"))}
                </li>
              ))}
          </ul>
        </section>
      )}
    </>
  );
}
