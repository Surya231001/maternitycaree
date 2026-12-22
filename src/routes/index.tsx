import type { ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { demoHead } from "@/lib/demo-head";
import { cn } from "@/lib/utils";

/*
 * Requirement: in one screen a stranger can say what this is, who it is for and what to tap.
 * One button. No names, roles or feature lists here; people are introduced inside the story.
 */
export const Route = createFileRoute("/")({
  head: demoHead(
    "Help between pregnancy check-ups",
    "An app maternity hospitals give their patients. She says what feels wrong, sees how soon she needs care, and her own doctor replies.",
  ),
  component: Index,
});

const STEPS: { title: string; text: string; picture: ReactNode }[] = [
  {
    title: "She says what feels wrong",
    text: "A few taps from home, day or night.",
    picture: <Bubble from="her">Headache since this morning. My vision is blurred.</Bubble>,
  },
  {
    title: "She sees how soon she needs care",
    text: "Now, today, or during clinic hours. No waiting for a reply.",
    picture: (
      <p className="rounded-2xl bg-destructive p-4 text-lg font-semibold text-destructive-foreground">
        This needs care now. Go to the nearest emergency department.
      </p>
    ),
  },
  {
    title: "Her own doctor sees it and replies",
    text: "The report stays open until someone at the hospital answers.",
    picture: (
      <Bubble from="doctor">I’ve seen your report. Come in now, we’re expecting you.</Bubble>
    ),
  },
];

function Bubble({ from, children }: { from: "her" | "doctor"; children: ReactNode }) {
  return (
    <p
      className={cn(
        "max-w-[92%] rounded-2xl p-4 text-lg",
        from === "her"
          ? "rounded-bl-sm border border-border bg-card"
          : "ml-auto rounded-br-sm bg-primary text-primary-foreground",
      )}
    >
      {children}
    </p>
  );
}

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
          Between check-ups, no pregnant woman should have to guess.
        </h1>
        <p className="mt-6 text-xl leading-relaxed">
          CARE Companion is an app a maternity hospital gives its patients. When something feels
          wrong, she finds out how soon she needs care, and her own doctor finds out too.
        </p>
        <div className="mt-8">
          <StartButton />
          <p className="mt-3 text-muted-foreground">5 short steps. No sign-up.</p>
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
