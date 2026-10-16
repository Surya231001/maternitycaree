import { createFileRoute, Link } from "@tanstack/react-router";
import { Baby, CalendarHeart, ClipboardList, HeartPulse, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Manipal Maternity CARE Companion — Care, coordinated" },
      {
        name: "description",
        content:
          "A development prototype exploring how maternity, postpartum, newborn and early pediatric care can be coordinated in one companion experience.",
      },
      {
        property: "og:title",
        content: "Manipal Maternity CARE Companion — Care, coordinated",
      },
      {
        property: "og:description",
        content:
          "A development prototype exploring how maternity, postpartum, newborn and early pediatric care can be coordinated in one companion experience.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

const journeyStages = [
  {
    icon: HeartPulse,
    title: "Pregnancy",
    description:
      "Follow the antenatal journey with visit milestones, education and check-ins shaped around each trimester.",
  },
  {
    icon: ClipboardList,
    title: "Delivery & recovery",
    description:
      "Support for the transition from delivery into postpartum recovery, with structured follow-up and guidance.",
  },
  {
    icon: Baby,
    title: "Newborn care",
    description:
      "Early-days support for feeding, sleep and newborn wellbeing as the family settles in.",
  },
  {
    icon: CalendarHeart,
    title: "Early pediatric care",
    description:
      "Continuity into the first 24 months, with growth check-ins and age-appropriate care topics.",
  },
];

function Index() {
  return (
    <main id="main-content" className="flex-1">
      {/* Hero */}
      <section className="px-4 pt-14 pb-16 sm:pt-20 sm:pb-24">
        <div className="mx-auto w-full max-w-5xl text-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-xs font-semibold tracking-wide text-primary uppercase">
            <ShieldCheck className="size-4" aria-hidden="true" />
            Development prototype
          </p>
          <h1 className="mx-auto mt-6 max-w-3xl text-4xl leading-tight text-foreground sm:text-5xl md:text-6xl">
            Maternity and pediatric care, gently coordinated
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">
            The Manipal Maternity CARE Companion explores how patients and care teams could stay
            connected across pregnancy, delivery, postpartum recovery, newborn care and the first 24
            months of a child&apos;s life.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <SignInCta variant="hero" />
            <Link
              to="/demo"
              className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-primary bg-card px-8 py-2.5 text-base font-semibold text-primary transition-colors hover:bg-secondary sm:w-auto"
            >
              Try the synthetic demo
            </Link>
            <a
              href="#journey"
              className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-border bg-card px-8 py-2.5 text-base font-semibold text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:w-auto"
            >
              Explore the journey
            </a>
          </div>
        </div>
      </section>

      {/* Journey stages */}
      <section
        id="journey"
        aria-labelledby="journey-heading"
        className="border-t border-border bg-secondary/40 px-4 py-16 sm:py-20"
      >
        <div className="mx-auto w-full max-w-5xl">
          <h2 id="journey-heading" className="text-center text-3xl text-foreground sm:text-4xl">
            One continuous journey
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-center text-base leading-relaxed text-muted-foreground">
            The companion is being designed around four connected stages of care. These describe the
            direction of the product — the features shown here are not yet operational.
          </p>
          <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {journeyStages.map((stage) => (
              <li
                key={stage.title}
                className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
              >
                <div
                  className="flex size-11 items-center justify-center rounded-xl bg-secondary text-primary"
                  aria-hidden="true"
                >
                  <stage.icon className="size-6" />
                </div>
                <h3 className="mt-4 text-xl text-foreground">{stage.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {stage.description}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Honest status */}
      <section aria-labelledby="status-heading" className="px-4 py-16 sm:py-20">
        <div className="mx-auto w-full max-w-3xl rounded-2xl border border-border bg-card p-8 text-center shadow-[var(--shadow-soft)] sm:p-10">
          <h2 id="status-heading" className="text-2xl text-foreground sm:text-3xl">
            An early prototype, honestly labelled
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            This is a development prototype built with synthetic sample data only. It is not
            clinically validated, it is not connected to any hospital system, and it is not a
            substitute for care from a qualified clinician. Features are added incrementally as they
            are designed, reviewed and approved.
          </p>
          <div className="mt-8">
            <SignInCta />
          </div>
        </div>
      </section>
    </main>
  );
}

// Session-aware sign-in affordance: shows "Go to your account" once signed in.
// Rendered with a stable signed-out default to avoid hydration mismatch; the
// session is read from localStorage only after mount.
function SignInCta({ variant }: { variant?: "hero" }) {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    // Validate with the server (getSession would trust a stale cached
    // session); a failed check also clears the stale session client-side.
    supabase.auth.getUser().then(({ data }) => setSignedIn(Boolean(data.user)));
  }, []);

  const base =
    "inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-8 py-2.5 text-base font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
  const className =
    variant === "hero" ? `${base} w-full shadow-[var(--shadow-soft)] sm:w-auto` : base;

  return (
    <Link to={signedIn ? "/account" : "/auth"} className={className}>
      {signedIn ? "Go to your account" : "Sign in to the prototype"}
    </Link>
  );
}
