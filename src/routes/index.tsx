import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, HeartHandshake, ShieldCheck, Check } from "lucide-react";
import { CareIllustration } from "@/components/CareIllustration";
import { demoHead } from "@/lib/demo-head";

export const Route = createFileRoute("/")({
  head: demoHead(
    "One care plan, from pregnancy to age two.",
    "Know what comes next. Know who is helping.",
  ),
  component: Index,
});
const people = [
  ["asha", "Asha Rao", "Patient", "28 weeks pregnant. A clear next step."],
  ["ravi", "Ravi Rao", "Caregiver", "Help with the care Asha shares."],
  ["meera", "Dr. Meera Iyer", "Clinician", "A named owner for every concern."],
  ["neha", "Neha Kulkarni", "Coordinator", "Keep visits and follow-ups moving."],
  ["sam", "Sam Thomas", "Admin", "Protect access and accountability."],
] as const;
function Index() {
  return (
    <main id="main-content" className="flex-1">
      <section className="mx-auto grid max-w-6xl items-center gap-8 px-5 py-12 md:grid-cols-[1.2fr_1fr] md:py-20 sm:px-6">
        <div>
          <p className="mb-5 text-sm font-semibold tracking-[0.16em] uppercase text-primary">
            From one chapter to the next
          </p>
          <h1 className="max-w-2xl text-4xl leading-[1.12] sm:text-5xl lg:text-6xl">
            One care plan, from pregnancy to age two.
          </h1>
          <p className="mt-6 text-xl leading-relaxed text-muted-foreground">
            Know what comes next.
            <br />
            Know who is helping.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/demo" search={{ as: "asha" }} className="care-button care-button-primary">
              Explore as Asha <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <Link to="/demo" search={{ as: "farah" }} className="care-button care-button-quiet">
              Follow Farah’s urgent report
            </Link>
            <Link to="/demo" search={{ as: "lakshmi" }} className="care-button care-button-quiet">
              Explore as Lakshmi and her baby
            </Link>
            <Link to="/demo" search={{ as: "meera" }} className="care-button care-button-quiet">
              See the care team view
            </Link>
            <Link to="/impact" className="care-button care-button-quiet">
              See the impact
            </Link>
          </div>
        </div>
        <div className="mx-auto w-full max-w-md">
          <CareIllustration />
        </div>
      </section>
      <section id="journey" className="border-y border-border bg-card">
        <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">
            The space between visits
          </p>
          <h2 className="mt-3 max-w-2xl text-3xl sm:text-4xl">
            Care happens in visits.
            <br />
            Families live in between.
          </h2>
          <ol className="mt-10 grid gap-7 sm:grid-cols-2 lg:grid-cols-4">
            {["Follow your plan", "Report a concern", "Get a response", "Continue after birth"].map(
              (s, i) => (
                <li key={s} className="border-l-2 border-primary/25 pl-5">
                  <span className="text-sm font-semibold text-primary">0{i + 1}</span>
                  <h3 className="mt-2 text-xl">{s}</h3>
                </li>
              ),
            )}
          </ol>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-5 py-14 sm:px-6">
        <div className="flex items-center gap-3">
          <HeartHandshake className="text-primary" aria-hidden="true" />
          <h2 className="text-3xl">Different roles. One care team.</h2>
        </div>
        <div className="mt-8 divide-y divide-border">
          {people.map(([id, name, role, line]) => (
            <Link
              key={id}
              to="/demo"
              search={{ as: id }}
              className="group grid grid-cols-[1fr_auto] gap-3 py-5 sm:grid-cols-[170px_1fr_auto] items-center focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span className="font-semibold text-primary">{role}</span>
              <span>
                <strong className="font-semibold">{name}</strong>
                <span className="block text-muted-foreground">{line}</span>
              </span>
              <ArrowRight
                size={20}
                className="col-start-2 row-start-1 sm:col-start-3 text-primary"
                aria-hidden="true"
              />
            </Link>
          ))}
        </div>
      </section>
      <section className="bg-secondary/60">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 sm:px-6 md:grid-cols-2">
          <div>
            <ShieldCheck size={28} className="mb-3 text-primary" aria-hidden="true" />
            <h2 className="text-3xl">Care with clear boundaries.</h2>
            <p className="mt-4 text-muted-foreground">
              Your choices shape who can see your care. Every change leaves a record.
            </p>
          </div>
          <ul className="space-y-4">
            {[
              "Versioned consent, with access you can withdraw.",
              "A second clinician approves a published care plan.",
              "People own care decisions. AI never decides urgency.",
              "An audit trail for changes and follow-up.",
            ].map((t) => (
              <li key={t} className="flex gap-3">
                <Check className="shrink-0 text-primary" size={20} aria-hidden="true" />
                {t}
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section id="about" className="mx-auto max-w-6xl px-5 py-14 sm:px-6">
        <h2 className="text-3xl">About this project</h2>
        <div className="mt-5 max-w-3xl space-y-4 leading-relaxed text-muted-foreground">
          <p>
            CARE Companion brings families and their care team together from pregnancy through a
            child’s first two years. Each visitor has a private care space on Supabase, with records
            that stay when you refresh. Reset restores the starting records.
          </p>
          <p className="font-semibold text-foreground">
            Demo with fictional patients. Not for medical use.
          </p>
          <p>
            Safety rules run in this demo and need clinical approval before real use. Articles need
            clinical review. This project does not replace a clinician or promise around-the-clock
            care.
          </p>
          <p>Built with TanStack Start, React 19, TypeScript and Tailwind CSS.</p>
        </div>
      </section>
    </main>
  );
}
