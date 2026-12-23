import type { ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { demoHead } from "@/lib/demo-head";

/*
 * Requirement: in one screen a stranger can say what this is, who it is for and what to tap.
 * One button. No names of people or feature lists above the pictures.
 */
export const Route = createFileRoute("/")({
  head: demoHead(
    "Keep more mothers, from first visit to birth",
    "The whole hospital day on one page, so no visit is lost when a doctor gets an emergency.",
  ),
  component: Index,
});

function Line({ name, state, good }: { name: string; state: string; good: boolean }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2">
      <span className="font-semibold">{name}</span>
      <span className="flex items-center gap-2">
        <span className={`size-2.5 rounded-full ${good ? "bg-primary" : "bg-destructive"}`} />
        {state}
      </span>
    </li>
  );
}
const CARD = "rounded-2xl border border-border bg-card px-4 py-2 text-lg";

const STEPS: { title: string; text: string; picture: ReactNode }[] = [
  {
    title: "Everyone sees the same day",
    text: "Doctors, theatres and check-up rooms on one page. One tap changes it for the whole team.",
    picture: (
      <ul className={`${CARD} divide-y divide-border`}>
        <Line name="Dr. Meera" state="In theatre until 2 pm" good={false} />
        <Line name="Theatre 2" state="Free" good />
        <Line name="Check-up room 2" state="Closed" good={false} />
      </ul>
    ),
  },
  {
    title: "No visit is lost in the change",
    text: "The care team sees which mothers are affected before they leave home, and offers new times.",
    picture: (
      <div className={`${CARD} py-4`}>
        <p className="font-semibold">11:30, Ritu needs a new time</p>
        <p className="mt-2 flex flex-wrap gap-2">
          <span className="rounded-xl bg-primary px-4 py-2 text-primary-foreground">12:00</span>
          <span className="rounded-xl bg-primary px-4 py-2 text-primary-foreground">2:00</span>
        </p>
      </div>
    ),
  },
  {
    title: "Someone asks before she leaves",
    text: "The care team knows where each mother plans to give birth, and why she might go elsewhere.",
    picture: (
      <div className={`${CARD} py-4`}>
        <p className="font-semibold">Ritu, 31 weeks: not sure</p>
        <p className="mt-1 text-muted-foreground">A visit was cancelled. Ask her today.</p>
      </div>
    ),
  },
  {
    title: "You see who stays, and why others leave",
    text: "Then you fix the reasons that are yours to fix.",
    picture: (
      <div className={`${CARD} py-4`}>
        <p>
          <span className="font-display text-3xl text-primary">55%</span> gave birth here
        </p>
        <p className="text-muted-foreground">Invented number, for the demo</p>
      </div>
    ),
  },
];

function StartButton() {
  return (
    <Link to="/story" className="care-button care-button-primary min-h-14 px-7 text-lg">
      See how it works <ArrowRight size={20} aria-hidden="true" />
    </Link>
  );
}

function Index() {
  return (
    <main id="main-content" className="flex-1">
      <section className="mx-auto max-w-3xl px-5 py-12 sm:px-6 sm:py-20">
        <h1 className="text-4xl leading-[1.12] sm:text-5xl">
          Mothers shouldn’t leave your hospital because of a missed call.
        </h1>
        <p className="mt-6 text-xl leading-relaxed">
          CARE Companion is for maternity hospitals where two or three people run everything by
          phone and Excel. It shows the whole day on one page, so when a doctor gets an emergency,
          no visit is lost and no mother is forgotten.
        </p>
        <div className="mt-8">
          <StartButton />
          <p className="mt-3 text-muted-foreground">One morning, in 6 short steps. No sign-up.</p>
        </div>
      </section>
      <section aria-label="How it works" className="border-t border-border bg-secondary/50">
        <ol className="mx-auto grid max-w-3xl gap-10 px-5 py-12 sm:px-6">
          {STEPS.map((s, i) => (
            <li key={s.title} className="grid items-center gap-4 sm:grid-cols-2 sm:gap-10">
              <div>
                <h2 className="text-2xl">
                  {i + 1}. {s.title}
                </h2>
                <p className="mt-2 text-lg text-muted-foreground">{s.text}</p>
              </div>
              <div aria-hidden="true">{s.picture}</div>
            </li>
          ))}
        </ol>
        <p className="mx-auto max-w-3xl px-5 pb-12 text-lg sm:px-6">
          Planned next: a mother reports what feels wrong, is told how soon she needs care, and her
          own doctor replies.{" "}
          <Link
            to="/demo"
            search={{ as: "farah" }}
            className="font-semibold text-primary underline"
          >
            Try it as Farah
          </Link>
        </p>
      </section>
      <section className="mx-auto max-w-3xl px-5 py-12 sm:px-6">
        <StartButton />
        <p className="mt-5">
          <Link to="/explore" className="font-semibold text-primary underline">
            Or look around on your own
          </Link>
        </p>
      </section>
    </main>
  );
}
