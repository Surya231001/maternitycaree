import { createFileRoute, Link, Outlet } from "@tanstack/react-router";

import { useDemo, run } from "@/domain/useDemo";
import type { Role } from "@/domain/types";

const NAV: Record<Role, { to: string; label: string }[]> = {
  patient: [
    { to: "/demo/patient", label: "Home" },
    { to: "/demo/patient/symptoms", label: "Symptoms" },
    { to: "/demo/patient/plan", label: "Care plan" },
    { to: "/demo/patient/appointments", label: "Appointments" },
    { to: "/demo/patient/learn", label: "Learn" },
    { to: "/demo/patient/family", label: "Family" },
    { to: "/demo/patient/consent", label: "Consent" },
    { to: "/demo/patient/help", label: "Help" },
  ],
  caregiver: [{ to: "/demo/caregiver", label: "Shared view" }],
  clinician: [
    { to: "/demo/care", label: "Worklist" },
    { to: "/demo/care/alerts", label: "Alert queue" },
    { to: "/demo/care/incidents", label: "Incidents" },
  ],
  operations: [{ to: "/demo/ops", label: "Operations" }],
  security_admin: [{ to: "/demo/admin", label: "Admin & security" }],
};

export const Route = createFileRoute("/demo")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Demo workspace — Manipal Maternity CARE Companion" },
      {
        name: "description",
        content: "Synthetic-data demo of patient, care-team, operations and admin workflows.",
      },
      { property: "og:title", content: "Demo workspace — Manipal Maternity CARE Companion" },
      {
        property: "og:description",
        content: "Synthetic-data demo of patient, care-team, operations and admin workflows.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DemoLayout,
});

function DemoLayout() {
  const { state, me, store } = useDemo();
  return (
    <div className="flex-1">
      <div className="border-b border-border bg-secondary/60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          <span className="rounded-md bg-banner px-2 py-1 text-xs font-bold tracking-wide text-banner-foreground uppercase">
            Demo mode · synthetic records · resets on reload
          </span>
          <label htmlFor="persona" className="text-sm font-semibold">
            Viewing as
          </label>
          <select
            id="persona"
            value={me.id}
            onChange={(e) => run(() => store.switchPersona(e.target.value))}
            className="min-h-10 rounded-lg border border-input bg-background px-2 text-sm"
          >
            {state.personas.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.revoked ? " — revoked" : ""}
              </option>
            ))}
          </select>
          <span className="text-xs text-muted-foreground">
            Persona switching is a demo convenience, not real sign-in.
          </span>
          <Link
            to="/demo"
            className="ml-auto text-sm font-semibold text-primary underline-offset-4 hover:underline"
          >
            All workspaces
          </Link>
        </div>
        <nav aria-label="Workspace" className="mx-auto max-w-6xl overflow-x-auto px-4 sm:px-6">
          <ul className="flex gap-1 pb-2">
            {NAV[me.role].map((n) => (
              <li key={n.to}>
                <Link
                  to={n.to}
                  activeOptions={{ exact: true }}
                  className="inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-semibold whitespace-nowrap text-muted-foreground hover:bg-card hover:text-foreground"
                  activeProps={{ className: "bg-card text-foreground shadow-[var(--shadow-soft)]" }}
                >
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <main id="main-content" className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
