import { createFileRoute, Link } from "@tanstack/react-router";

import { PageHeader, Panel } from "@/components/demo/kit";
import { btn } from "@/components/demo/btn";
import { ROLE_HOME, ROLE_LABEL } from "@/domain/personas";
import { useDemo, run } from "@/domain/useDemo";
import type { Role } from "@/domain/types";
import { demoHead } from "@/lib/demo-head";

export const Route = createFileRoute("/demo/")({
  head: demoHead("All workspaces", "Choose one of eight fictional people to explore the demo."),
  component: DemoHome,
});

const BLURB: Record<Role, string> = {
  patient: "Log symptoms, see your plan, request appointments, manage consent.",
  caregiver: "See what a linked family member has chosen to share.",
  clinician: "Review entries, set triage, record safety reviews, approve plans.",
  operations: "Confirm appointment requests, finish follow-up tasks, track escalations.",
  security_admin: "Accounts, access revocation, policy versions, incidents and the audit trail.",
};

function DemoHome() {
  const { state, store } = useDemo();
  return (
    <>
      <PageHeader
        title="Choose who to view as"
        intro="Every person and record here is fictional. What you change stays in this browser tab and clears when you reload."
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {state.personas.map((p) => (
          <Panel key={p.id}>
            <p className="text-xs font-semibold tracking-wide text-primary uppercase">
              {ROLE_LABEL[p.role]}
            </p>
            <h2 className="mt-1 text-lg">{p.name}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{BLURB[p.role]}</p>
            <Link to={ROLE_HOME[p.role]} search={{ as: p.id }} className={`${btn} mt-4`}>
              Continue as {p.name.split(" (")[0]}
            </Link>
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
