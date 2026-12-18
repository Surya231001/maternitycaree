import { useEffect } from "react";
import { createFileRoute, Outlet, retainSearchParams, useNavigate } from "@tanstack/react-router";

import { NavLink } from "@/components/NavLink";
import { DEFAULT_PERSONA_ID, ROLE_HOME, isPersonaId } from "@/domain/personas";
import { useDemo } from "@/domain/useDemo";
import type { Role } from "@/domain/types";
import { demoHead } from "@/lib/demo-head";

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

const base = demoHead(
  "Demo workspace",
  "Patient, caregiver, clinician, operations and security-admin workspaces on synthetic data.",
);

export const Route = createFileRoute("/demo")({
  ssr: false,
  // The active persona lives in the URL so reloads and shared links keep it.
  validateSearch: (search: Record<string, unknown>): { as?: string } =>
    typeof search["as"] === "string" ? { as: search["as"] } : {},
  search: { middlewares: [retainSearchParams(["as"])] },
  head: () => ({ meta: [...base().meta, { name: "robots", content: "noindex" }] }),
  component: DemoLayout,
});

function DemoLayout() {
  const { state, me } = useDemo();
  const { as } = Route.useSearch();
  const navigate = useNavigate();
  const known = isPersonaId(state, as);

  // A missing or unknown persona falls back to the default, written into the URL.
  useEffect(() => {
    if (!known) navigate({ to: ".", search: { as: DEFAULT_PERSONA_ID }, replace: true });
  }, [known, navigate]);

  return (
    <div className="flex-1">
      <div className="border-b border-border bg-secondary/60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          <label htmlFor="persona" className="text-sm font-semibold">
            Viewing as
          </label>
          <select
            id="persona"
            value={me.id}
            onChange={(e) => {
              const next = state.personas.find((p) => p.id === e.target.value);
              if (next) navigate({ to: ROLE_HOME[next.role], search: { as: next.id } });
            }}
            className="min-h-10 max-w-full rounded-lg border border-input bg-background px-2 text-sm"
          >
            {state.personas.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.revoked ? " — access revoked" : ""}
              </option>
            ))}
          </select>
          <NavLink
            to="/demo"
            className="ml-auto inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-semibold"
            activeClassName="bg-card text-foreground shadow-[var(--shadow-soft)]"
            inactiveClassName="text-primary underline-offset-4 hover:underline"
          >
            All workspaces
          </NavLink>
        </div>
        <nav aria-label="Workspace" className="mx-auto max-w-6xl px-4 sm:px-6">
          <ul className="flex flex-wrap gap-1 pb-2">
            {NAV[me.role].map((n) => (
              <li key={n.to}>
                <NavLink
                  to={n.to}
                  className="inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-semibold whitespace-nowrap"
                  activeClassName="bg-card text-foreground shadow-[var(--shadow-soft)]"
                  inactiveClassName="text-muted-foreground hover:bg-card hover:text-foreground"
                >
                  {n.label}
                </NavLink>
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
