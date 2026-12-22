import { useState } from "react";
import { field, type Stay } from "@/domain/care-foundation";
import { istDate, pregnancyWeeks, upcomingVisits } from "@/domain/care-view";
import {
  LEAVE_REASONS,
  OFFER,
  PLAN_LABEL,
  sortStays,
  stillToDo,
  visitsChanged,
} from "@/domain/ops";
import { AT, useStory } from "@/lib/story";
import { useCare } from "./space";
import { Pill, Section } from "./bits";
import { ActionDialog, type ActionSpec } from "./ActionDialog";

const offerFor = (reason: string) => (OFFER as Record<string, string | undefined>)[reason];

/** One question on every call: where does she plan to give birth? The answer shows who may leave, and why. */
export function BirthPlans() {
  const { space: s, change } = useCare();
  const guided = useStory() === AT.plan;
  const [spec, setSpec] = useState<ActionSpec | null>(null);
  const today = s.today || istDate(new Date());
  // A changed visit is when a mother starts to think about leaving, so she is asked first.
  const changed = visitsChanged(s.day);
  const todo = (x: Stay) =>
    stillToDo(
      x,
      x.due_date ? pregnancyWeeks(x.due_date, today) : undefined,
      upcomingVisits(s.appointments, today).some((v) => field(v, "patient_id") === x.patient_id),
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
        initial: guided ? "here" : x.plan === "not_asked" ? "" : x.plan,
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
      // The story keeps to the one question it is about.
      ...(guided
        ? []
        : [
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
          ]),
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
      if (guided) window.scrollTo({ top: 0 });
    },
  });
  return (
    <Section title="Where each mother plans to give birth">
      <ul className="grid gap-3">
        {sortStays(s.stays, changed).map((x) => (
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
            {changed.has(x.patient_id) && ["unsure", "not_asked"].includes(x.plan) && (
              <p className="mt-1 font-semibold">Her visit changed today. Ask her today.</p>
            )}
            {!guided && todo(x) && (
              <p className="mt-1 text-muted-foreground">Still to do: {todo(x)}.</p>
            )}
            {(!guided || x.patient_id === "ritu") && (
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
            )}
          </li>
        ))}
      </ul>
      <ActionDialog spec={spec} onClose={() => setSpec(null)} />
    </Section>
  );
}
