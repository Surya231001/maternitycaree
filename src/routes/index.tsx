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
    "Find high-risk pregnancies early",
    "Every check-up gives a risk level, her doctor is told at once, and no visit is lost.",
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
    title: "It starts with the mother",
    text: "On her phone she sees her progress, adds her readings, books her own visits and asks questions.",
    picture: (
      <div className={`${CARD} py-4`}>
        <p className="font-semibold">When is my doctor free?</p>
        <p className="mt-2 flex flex-wrap gap-2">
          <span className="rounded-xl bg-primary px-4 py-2 text-primary-foreground">
            Thu, 10:30 am
          </span>
          <span className="rounded-xl bg-primary px-4 py-2 text-primary-foreground">
            Fri, 9:30 am
          </span>
        </p>
      </div>
    ),
  },
  {
    title: "Every check-up gives a risk level",
    text: "Blood pressure, haemoglobin and sugar go through fixed rules. High or low risk, always with the reason.",
    picture: (
      <ul className={`${CARD} divide-y divide-border`}>
        <Line name="Meenakshi" state="High risk: anaemia" good={false} />
        <Line name="Asha" state="Low risk" good />
      </ul>
    ),
  },
  {
    title: "Her doctor is told at once",
    text: "A high reading at home goes to the top of the doctor’s list. The doctor answers, and the care team calls her.",
    picture: (
      <div className={`${CARD} py-4`}>
        <p className="font-semibold">Farah, 156/102 at home</p>
        <p className="mt-1 text-muted-foreground">Dr. Meera: please come in now</p>
      </div>
    ),
  },
  {
    title: "Her visit survives a busy day",
    text: "When a doctor gets an emergency, the affected mothers are listed. Each one chooses a new time.",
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
    title: "You can measure it every week",
    text: "Which mothers are up to date, and which ones nobody has reached.",
    picture: (
      <div className={`${CARD} py-4`}>
        <p>
          <span className="font-display text-3xl text-primary">6 of 8</span> mothers up to date
        </p>
        <p className="text-muted-foreground">Invented numbers, for the demo</p>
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
          Find high-risk pregnancies early. See every mother on time.
        </h1>
        <p className="mt-6 text-xl leading-relaxed">
          CARE Companion joins the mother and her hospital. She sends readings, books visits and
          asks questions. Every check-up sorts her by risk, her doctor is told at once, and her
          visits stay on track.
        </p>
        <div className="mt-8">
          <StartButton />
          <p className="mt-3 text-muted-foreground">Eight short steps. No sign-up.</p>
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
