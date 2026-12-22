import { useState } from "react";
import type { Stay } from "@/domain/care-foundation";
import { istDate, pregnancyWeeks } from "@/domain/care-view";
import { LEAVE_REASONS, PLAN_LABEL, sortStays } from "@/domain/ops";
import { useCare } from "./space";
import { Pill, Section } from "./bits";
import { ActionDialog, type ActionSpec } from "./ActionDialog";

/** One question on every call: where does she plan to give birth? The answer shows who may leave, and why. */
export function BirthPlans() {
  const { space: s, change } = useCare();
  const [spec, setSpec] = useState<ActionSpec | null>(null);
  const today = s.today || istDate(new Date());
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
    ],
    check: (v) => (v["plan"] !== "here" && !v["text"] ? "Choose the main reason." : undefined),
    run: (v) =>
      change({
        action: "stay_save",
        patient_id: x.patient_id,
        plan: v["plan"] as "here" | "unsure" | "elsewhere",
        ...(v["plan"] !== "here" && v["text"] ? { text: v["text"] } : {}),
      }),
  });
  return (
    <Section title="Where each mother plans to give birth">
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
