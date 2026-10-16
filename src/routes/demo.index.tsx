import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { PageHeader, Panel } from "@/components/demo/kit";
import { useDemo, run } from "@/domain/useDemo";
import type { Role } from "@/domain/types";

export const Route = createFileRoute("/demo/")({ component: DemoHome });

const HOME: Record<Role, string> = {
  patient: "/demo/patient",
  caregiver: "/demo/caregiver",
  clinician: "/demo/care",
  operations: "/demo/ops",
  security_admin: "/demo/admin",
};
const BLURB: Record<Role, string> = {
  patient: "Log symptoms, see your plan, request appointments, manage consent.",
  caregiver: "See what a linked family member has chosen to share.",
  clinician: "Review entries, set triage, record safety reviews, approve plans.",
  operations: "Track appointment requests, follow-up tasks and escalations.",
  security_admin: "Roles, audit, rules registry, step-up and provisioning harness.",
};

function DemoHome() {
  const { state, store } = useDemo();
  const navigate = useNavigate();
  return (
    <>
      <PageHeader
        title="Choose a demo persona"
        intro="Every person and record here is fictional. Nothing is saved to a server, nothing is sent anywhere, and the app makes no clinical decisions."
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {state.personas.map((p) => (
          <Panel key={p.id}>
            <p className="text-xs font-semibold tracking-wide text-primary uppercase">
              {p.role.replace("_", " ")}
            </p>
            <h2 className="mt-1 text-lg">{p.name}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{BLURB[p.role]}</p>
            <button
              type="button"
              className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              onClick={() => run(() => store.switchPersona(p.id)) && navigate({ to: HOME[p.role] })}
            >
              Continue as {p.name.split(" (")[0]}
            </button>
          </Panel>
        ))}
      </div>
      <button
        type="button"
        className="mt-6 text-sm font-semibold text-primary underline"
        onClick={() => run(() => store.reset(), "Demo data reset")}
      >
        Reset demo data
      </button>
    </>
  );
}
