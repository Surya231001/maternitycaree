import { useState } from "react";
import { field, type Stay } from "@/domain/care-foundation";
import { allVisits, istDate, pregnancyWeeks, upcomingVisits } from "@/domain/care-view";
import { LEAVE_REASONS, OFFER, PLAN_LABEL, sortStays, stillToDo } from "@/domain/ops";
import { useCare } from "./space";
import { Pill, Section } from "./bits";
import { ActionDialog, type ActionSpec } from "./ActionDialog";

const offerFor = (reason: string) => (OFFER as Record<string, string | undefined>)[reason];

/** One question on every call: where does she plan to give birth? Nobody guesses: she is asked, and she gives the reason. */
export function BirthPlans() {
  const { space: s, change } = useCare();
  const [spec, setSpec] = useState<ActionSpec | null>(null);
  const today = s.today || istDate(new Date());
  const todo = (x: Stay) =>
    stillToDo(
      x,
      x.due_date ? pregnancyWeeks(x.due_date, today) : undefined,
      upcomingVisits(allVisits(s.appointments, s.day), today).some(
        (v) => field(v, "patient_id") === x.patient_id,
      ),
    ).join(", ");
  const ask = (x: Stay): ActionSpec => ({
    title: `Where does ${x.name} plan to give birth?`,
    description: "Ask, don’t persuade. If she has chosen another hospital, offer her records.",
    submit: "Save her answer",
    fields: [
      {
        name: "plan",
        label: "Her answer",
        type: "select",
        required: true,
        initial: x.plan === "not_asked" ? "" : x.plan,
        options: ["here", "unsure", "elsewhere"].map((value) => ({
          value,
          label: PLAN_LABEL[value] ?? value,
        })),
      },
      {
        name: "text",
        label: "Main reason, if not with us",
        type: "select",
        initial: x.reason,
        options: LEAVE_REASONS.map((value) => ({ value, label: value })),
      },
      {
        name: "estimate",
        label: "Written cost estimate",
        type: "select" as const,
        required: true,
        initial: x.estimate_given ? "yes" : "no",
        options: [
          { value: "yes", label: "Given" },
          { value: "no", label: "Not yet" },
        ],
      },
      {
        name: "after",
        label: "Baby’s checks and vaccines after the birth",
        type: "select" as const,
        required: true,
        initial: x.after_birth,
        options: [
          { value: "here", label: "Here, or here when she comes back" },
          { value: "elsewhere", label: "Somewhere else" },
          { value: "not_asked", label: "Not asked yet" },
        ],
      },
    ],
    check: (v) => (v["plan"] !== "here" && !v["text"] ? "Choose the main reason." : undefined),
    run: async (v) => {
      await change({
        action: "stay_save",
        patient_id: x.patient_id,
        plan: v["plan"] as "here" | "unsure" | "elsewhere",
        ...(v["plan"] !== "here" && v["text"] ? { text: v["text"] } : {}),
        ...(v["estimate"] ? { estimate_given: v["estimate"] === "yes" } : {}),
        ...(v["after"] ? { after_birth: v["after"] as Stay["after_birth"] } : {}),
      });
    },
  });
  return (
    <Section title="Where each mother says she’ll give birth">
      <p className="mb-3 text-muted-foreground">
        Asked at her visits, never guessed. Trust in her doctor, cost, family and distance all
        count.
      </p>
      <ul className="grid gap-3">
        {sortStays(s.stays).map((x) => (
          <li key={x.patient_id} className="rounded-2xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h3 className="font-sans text-lg font-semibold">{x.name}</h3>
              {x.due_date && (
                <span className="text-muted-foreground">
                  {pregnancyWeeks(x.due_date, today)} weeks
                </span>
              )}
              <Pill tone={x.plan === "unsure" ? "coral" : x.plan === "here" ? "teal" : "quiet"}>
                {PLAN_LABEL[x.plan]}
              </Pill>
            </div>
            {x.reason && <p className="mt-1">{x.reason}.</p>}
            {x.plan === "unsure" && offerFor(x.reason) && (
              <p className="mt-1 text-primary">{offerFor(x.reason)}</p>
            )}
            {todo(x) && <p className="mt-1 text-muted-foreground">Still to do: {todo(x)}.</p>}
            <button
              className={`care-button mt-3 ${
                x.plan === "unsure" || x.plan === "not_asked"
                  ? "care-button-primary"
                  : "care-button-quiet"
              }`}
              onClick={() => setSpec(ask(x))}
            >
              {x.plan === "not_asked" ? "Record her answer" : "Update"}
            </button>
          </li>
        ))}
      </ul>
      <ActionDialog spec={spec} onClose={() => setSpec(null)} />
    </Section>
  );
}
