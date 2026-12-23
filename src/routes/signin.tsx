import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { accessCareSpace } from "@/lib/care-space.functions";
import { demoHead } from "@/lib/demo-head";
import { RoleMark, type RoleId } from "@/components/care/RoleMark";

/** One card for each kind of user: who signs in, what they do there, and what they are not shown. */
export const Route = createFileRoute("/signin")({
  validateSearch: (s: Record<string, unknown>): { done?: true } =>
    s["done"] ? { done: true } : {},
  head: demoHead("Sign in", "Patient, doctor, care coordinator or floor manager."),
  component: SignIn,
});

export const USERS: {
  role: RoleId;
  id: string;
  name: string;
  line: string;
  does: string[];
  hidden: string;
  others: [id: string, name: string][];
}[] = [
  {
    role: "patient",
    id: "ritu",
    name: "Ritu Sharma",
    line: "31 weeks pregnant, at home with her phone",
    does: [
      "See her progress and results",
      "Say how she feels, in ticks or her own words",
      "Book, change or cancel a visit",
      "Ask the AI assistant",
    ],
    hidden: "Only her own record",
    others: [
      ["asha", "Asha, 28 weeks"],
      ["farah", "Farah, 34 weeks, high blood pressure"],
      ["kavya", "Kavya, 37 weeks, missed a visit"],
      ["lakshmi", "Lakshmi, new mother"],
      ["ravi", "Ravi, Asha’s husband (family)"],
    ],
  },
  {
    role: "clinician",
    id: "meera",
    name: "Dr. Meera Iyer",
    line: "Obstetrician",
    does: [
      "Answer the most urgent reports first",
      "See every mother by risk, with the reason",
      "Add a check-up and open her full record",
      "Decide if a visit can wait",
    ],
    hidden: "Only mothers in her care",
    others: [["kiran", "Dr. Kiran Shetty"]],
  },
  {
    role: "coordinator",
    id: "neha",
    name: "Neha Kulkarni",
    line: "Runs bookings and calls",
    does: [
      "See which visits the day has upset",
      "Offer new times, or call",
      "Follow up mothers who missed a visit",
      "Record what each mother plans for the birth",
    ],
    hidden: "Bookings, risk level and tasks from doctors. No test results",
    others: [],
  },
  {
    role: "admin",
    id: "sam",
    name: "Sam Thomas",
    line: "Runs doctors and theatres on the floor",
    does: [
      "Mark a doctor in theatre, late or on leave, with times",
      "See which theatre is free, and when",
      "Know who may walk in without knowing",
      "Check the day’s numbers, and past days",
    ],
    hidden: "Doctors, theatres and visit times. No patient records",
    others: [],
  },
];

function SignIn() {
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
  return (
    <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 px-5 py-10 sm:px-6">
      <h1 className="text-3xl leading-tight sm:text-4xl">
        {done ? "One day, four users. Now try each one." : "Who is signing in?"}
      </h1>
      <p className="mt-4 text-lg">
        {done
          ? "What you did is still there. Sign in as anyone to see the same day from their side."
          : "Everyone works on the same day. What one person does, the others see."}{" "}
        This is a demo, so there is no password.
      </p>
      <ul className="mt-8 grid gap-4 md:grid-cols-2">
        {USERS.map((u) => (
          <li
            key={u.role}
            className="flex flex-col rounded-2xl border border-border bg-card p-5 sm:p-6"
          >
            <div>
              <RoleMark role={u.role} />
            </div>
            <h2 className="mt-3 text-2xl">{u.name}</h2>
            <p className="text-muted-foreground">{u.line}</p>
            <ul className="mt-4 mb-4 list-disc space-y-1 pl-5 text-lg marker:text-primary">
              {u.does.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
            <p className="mt-auto text-muted-foreground">
              <span className="font-semibold">Sees:</span> {u.hidden}
            </p>
            <Link
              to="/demo"
              search={{ as: u.id }}
              className="care-button care-button-primary mt-4 min-h-14 text-lg"
            >
              Sign in as {u.name.replace(/^(Dr\. )?(\S+).*/, "$1$2")}{" "}
              <ArrowRight size={20} aria-hidden="true" />
            </Link>
            {u.others.length > 0 && (
              <details className="mt-3">
                <summary className="min-h-11 cursor-pointer py-2.5 font-semibold text-primary">
                  {u.role === "patient" ? "Other patients" : "Another doctor"}
                </summary>
                <ul>
                  {u.others.map(([id, name]) => (
                    <li key={id}>
                      <Link
                        to="/demo"
                        search={{ as: id }}
                        className="inline-flex min-h-11 items-center text-primary underline"
                      >
                        {name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Link to="/story" className="font-semibold text-primary underline">
          Watch one day through all four users
        </Link>
        {asking ? (
          <span className="flex flex-wrap items-center gap-3">
            Undo everything you’ve changed?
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
          </span>
        ) : (
          <button
            className="min-h-11 font-semibold text-primary underline"
            onClick={() => {
              reset.reset();
              setAsking(true);
            }}
          >
            Start the demo over
          </button>
        )}
      </div>
      <p role="status" className="mt-2 min-h-6 text-primary">
        {reset.isSuccess && !asking && "Done. Everything is back to the start of the day."}
      </p>
      {reset.isError && (
        <p role="alert" className="text-destructive">
          We couldn’t start over. Please try again.
        </p>
      )}
    </main>
  );
}
