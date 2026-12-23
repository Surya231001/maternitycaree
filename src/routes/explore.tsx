import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { accessCareSpace } from "@/lib/care-space.functions";
import { demoHead } from "@/lib/demo-head";

/** The only place that lists people. Each line says who they are and what their screen is for. */
export const Route = createFileRoute("/explore")({
  validateSearch: (s: Record<string, unknown>): { done?: true } =>
    s["done"] ? { done: true } : {},
  head: demoHead("Look around", "Open the app as a patient, a family member or the hospital."),
  component: Explore,
});

const GROUPS = [
  {
    title: "At the hospital",
    people: [
      [
        "neha",
        "Neha, care coordinator",
        "The whole day on one page, visits to sort out, and where each mother plans to give birth.",
      ],
      [
        "sam",
        "Sam, floor manager",
        "Which doctors, theatres and check-up rooms are running today.",
      ],
      ["meera", "Dr. Meera, doctor", "Who needs a reply first, and each patient’s record."],
    ],
  },
  {
    title: "At home",
    people: [
      [
        "ritu",
        "Ritu, pregnant",
        "31 weeks. She sees her visit today and picks a new time if it changes.",
      ],
      [
        "farah",
        "Farah, pregnant",
        "34 weeks. She reports what feels wrong and is told how soon she needs care.",
      ],
      ["asha", "Asha, pregnant", "28 weeks, all going well. Her plan and next visit."],
      ["lakshmi", "Lakshmi, new mother", "5 weeks after birth, with her baby’s vaccine dates."],
      ["ravi", "Ravi, Asha’s husband", "Sees only what Asha shares, and how he can help."],
    ],
  },
] as const;
const ROW =
  "grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-4 hover:bg-secondary/60 focus-visible:outline-2 focus-visible:outline-ring";

function Explore() {
  const { done } = Route.useSearch();
  const access = useServerFn(accessCareSpace);
  const qc = useQueryClient();
  const [asking, setAsking] = useState(false);
  const reset = useMutation({
    mutationFn: () => access({ data: { action: "reset" } }),
    onSuccess: (data) => {
      qc.setQueryData(["care-space"], data);
      setAsking(false);
    },
  });
  const row = (title: string, text: string) => (
    <>
      <span className="min-w-0">
        <span className="block text-lg font-semibold">{title}</span>
        <span className="block text-muted-foreground">{text}</span>
      </span>
      <ChevronRight size={20} className="text-primary" aria-hidden="true" />
    </>
  );
  return (
    <main id="main-content" className="mx-auto w-full max-w-3xl flex-1 px-5 py-10 sm:px-6">
      {done ? (
        <>
          <h1 className="text-3xl leading-tight sm:text-4xl">That’s the whole idea.</h1>
          <p className="mt-4 text-lg">
            Farah got help in time, and Ritu’s visit wasn’t lost because of it. Next, open the app
            as anyone below.
          </p>
        </>
      ) : (
        <>
          <h1 className="text-3xl leading-tight sm:text-4xl">Look around</h1>
          <p className="mt-4 text-lg">
            Open the app as one of these people. New here?{" "}
            <Link to="/story" className="font-semibold text-primary underline">
              See how it works first
            </Link>
            .
          </p>
        </>
      )}
      {GROUPS.map((g) => (
        <section key={g.title} className="mt-9">
          <h2 className="text-2xl">{g.title}</h2>
          <ul className="mt-2 divide-y divide-border border-y border-border">
            {g.people.map(([id, title, text]) => (
              <li key={id}>
                <Link to="/demo" search={{ as: id }} className={ROW}>
                  {row(title, text)}
                </Link>
              </li>
            ))}
            {g.title === "At the hospital" && (
              <li>
                <Link to="/impact" className={ROW}>
                  {row(
                    "Head of maternity",
                    "How many mothers stay, why others leave, and what that costs.",
                  )}
                </Link>
              </li>
            )}
          </ul>
        </section>
      ))}
      <div className="mt-9">
        {asking ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="w-full">Undo everything you’ve changed in this demo?</p>
            <button
              className="care-button care-button-primary"
              disabled={reset.isPending}
              onClick={() => reset.mutate()}
            >
              {reset.isPending ? "Starting over…" : "Start over"}
            </button>
            <button className="care-button care-button-quiet" onClick={() => setAsking(false)}>
              Keep my changes
            </button>
          </div>
        ) : (
          <button
            className="font-semibold text-primary underline"
            onClick={() => {
              reset.reset();
              setAsking(true);
            }}
          >
            Start the demo over
          </button>
        )}
        <p role="status" className="mt-2 min-h-6 text-primary">
          {reset.isSuccess && !asking && "Done. Everything is back to the start."}
        </p>
        {reset.isError && (
          <p role="alert" className="text-destructive">
            We couldn’t start over. Please try again.
          </p>
        )}
      </div>
    </main>
  );
}
