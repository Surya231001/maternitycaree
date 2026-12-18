import { createFileRoute, Link } from "@tanstack/react-router";
import { ClipboardList, HeartHandshake, HeartPulse, ShieldCheck, Stethoscope } from "lucide-react";

const DESCRIPTION =
  "One companion for pregnancy, birth, recovery and a child's first 24 months, with separate workspaces for patients, caregivers, clinicians, operations and security admins.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Manipal Maternity CARE Companion — Care, coordinated" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Manipal Maternity CARE Companion — Care, coordinated" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

const roles = [
  {
    icon: HeartPulse,
    title: "Patient",
    to: "/demo/patient",
    as: "p-asha",
    description:
      "Asha is 28 weeks pregnant. See her due date, to-dos, care plan, symptoms, appointments and consent choices.",
  },
  {
    icon: HeartHandshake,
    title: "Caregiver",
    to: "/demo/caregiver",
    as: "p-ravi",
    description:
      "Ravi sees only what Asha has agreed to share: her care plan and her appointment requests.",
  },
  {
    icon: Stethoscope,
    title: "Clinician",
    to: "/demo/care",
    as: "p-meera",
    description:
      "Dr. Meera triages every symptom entry, records safety reviews and approves a colleague's care plans.",
  },
  {
    icon: ClipboardList,
    title: "Operations",
    to: "/demo/ops",
    as: "p-neha",
    description:
      "Neha forwards, confirms or declines appointment requests and tracks follow-up tasks and escalations.",
  },
  {
    icon: ShieldCheck,
    title: "Security admin",
    to: "/demo/admin",
    as: "p-sam",
    description:
      "Sam revokes access after a second verification step, resolves incidents and reads the audit trail.",
  },
] as const;

const about = [
  {
    title: "The problem",
    body: "Care from pregnancy to a child's second birthday is spread across visits, phone calls and paper. Families lose track of what comes next, and care teams can't easily see what a patient has reported between visits.",
  },
  {
    title: "Five roles, one record",
    body: "Patients log symptoms, follow their plan and request appointments. Caregivers see only what is shared with them. Clinicians review and decide. Operations keep appointments and tasks moving. Security admins control access and read the audit trail.",
  },
  {
    title: "Safety design",
    body: "Consent is versioned and can be turned off at any time. A care plan is published only after a second clinician approves it. Triage is set by a clinician, never by the app. Every sensitive change is written to an audit trail.",
  },
  {
    title: "How it's built",
    body: "TanStack Start with React 19 and TypeScript, styled with Tailwind CSS. Accounts run on Lovable Cloud. The demo's rules are plain, tested TypeScript and its sample data lives only in the browser's memory.",
  },
];

function Index() {
  return (
    <main id="main-content" className="flex-1">
      <section className="px-4 pt-14 pb-16 sm:px-6 sm:pt-20 sm:pb-24">
        <div className="mx-auto w-full max-w-6xl text-center">
          <h1 className="mx-auto max-w-3xl text-4xl leading-tight text-foreground sm:text-5xl md:text-6xl">
            Maternity and pediatric care, gently coordinated
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">
            The Manipal Maternity CARE Companion keeps patients and care teams connected across
            pregnancy, delivery, postpartum recovery, newborn care and the first 24 months of a
            child&apos;s life.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              to="/demo"
              className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-primary px-8 py-2.5 text-base font-semibold text-primary-foreground shadow-[var(--shadow-soft)] transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:w-auto"
            >
              Open the demo
            </Link>
            <a
              href="#journey"
              className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-border bg-card px-8 py-2.5 text-base font-semibold text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:w-auto"
            >
              How it works
            </a>
          </div>
        </div>
      </section>

      <section
        id="journey"
        aria-labelledby="journey-heading"
        className="border-t border-border bg-secondary/40 px-4 py-16 sm:px-6 sm:py-20"
      >
        <div className="mx-auto w-full max-w-6xl">
          <h2 id="journey-heading" className="text-center text-3xl text-foreground sm:text-4xl">
            How it works
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-center text-base leading-relaxed text-muted-foreground">
            Five people use the same record in different ways. Open any workspace to try it with
            sample data.
          </p>
          <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {roles.map((role) => (
              <li key={role.title}>
                <Link
                  to={role.to}
                  search={{ as: role.as }}
                  className="flex h-full flex-col rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)] transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <span
                    className="flex size-11 items-center justify-center rounded-xl bg-secondary text-primary"
                    aria-hidden="true"
                  >
                    <role.icon className="size-6" />
                  </span>
                  <h3 className="mt-4 text-xl text-foreground">{role.title}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                    {role.description}
                  </p>
                  <span className="mt-4 text-sm font-semibold text-primary">
                    Open the {role.title.toLowerCase()} workspace
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="about-heading" className="px-4 py-16 sm:px-6 sm:py-20">
        <div className="mx-auto w-full max-w-6xl">
          <h2 id="about-heading" className="text-3xl text-foreground sm:text-4xl">
            About this project
          </h2>
          <dl className="mt-8 grid gap-5 md:grid-cols-2">
            {about.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
              >
                <dt className="text-xl text-foreground">{item.title}</dt>
                <dd className="mt-2 text-base leading-relaxed text-muted-foreground">
                  {item.body}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </main>
  );
}
