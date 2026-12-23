import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { demoHead } from "@/lib/demo-head";
import { RoleMark } from "@/components/care/RoleMark";
import { USERS } from "./signin";

/*
 * Requirement: in one screen a stranger can say what this is and who uses it. Then two choices:
 * watch one day through all four users, or sign in as one of them.
 */
export const Route = createFileRoute("/")({
  head: demoHead(
    "One day, four users, every mother on time",
    "A maternity hospital app for the patient, her doctor, the care coordinator and the floor manager.",
  ),
  component: Index,
});

/** How each one's work reaches the others, in the order it happens. */
const CHAIN = [
  ["patient", "Sends a reading from home, books and asks"],
  ["clinician", "Answers, checks her and sets her risk level"],
  ["admin", "Marks when a doctor is in theatre or away"],
  ["coordinator", "Sees who is affected and offers new times"],
  ["patient", "Chooses. Everyone sees her answer"],
] as const;

function Index() {
  return (
    <main id="main-content" className="flex-1">
      <section className="mx-auto max-w-3xl px-5 py-12 sm:px-6 sm:py-20">
        <h1 className="text-4xl leading-[1.12] sm:text-5xl">
          Find high-risk pregnancies early. See every mother on time.
        </h1>
        <p className="mt-6 text-xl leading-relaxed">
          CARE Companion is one app for a maternity hospital and its patients. Four kinds of user
          sign in, and all of them work on the same day.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/story" className="care-button care-button-primary min-h-14 px-7 text-lg">
            Watch one day <ArrowRight size={20} aria-hidden="true" />
          </Link>
          <Link
            to="/signin"
            search={{}}
            className="care-button care-button-quiet min-h-14 px-7 text-lg"
          >
            Sign in
          </Link>
        </div>
        <p className="mt-3 text-muted-foreground">Eight short steps. No password.</p>
      </section>
      <section className="border-t border-border bg-secondary/50">
        <div className="mx-auto max-w-3xl px-5 py-12 sm:px-6">
          <h2 className="text-2xl">Who uses it</h2>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2">
            {USERS.map((u) => (
              <li key={u.role} className="rounded-2xl border border-border bg-card p-5">
                <RoleMark role={u.role} />
                <p className="mt-3 text-lg">{u.does.slice(0, 2).join(". ")}.</p>
                <Link
                  to="/demo"
                  search={{ as: u.id }}
                  className="mt-2 inline-flex min-h-11 items-center font-semibold text-primary underline"
                >
                  Sign in as {u.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="mx-auto max-w-3xl px-5 py-12 sm:px-6">
        <h2 className="text-2xl">How their work connects</h2>
        <ol className="mt-5 border-l-2 border-border">
          {CHAIN.map(([role, text]) => (
            <li key={text} className="relative pb-6 pl-6 last:pb-0">
              <span
                aria-hidden="true"
                className="absolute top-2 -left-[7px] size-3 rounded-full bg-primary"
              />
              <RoleMark role={role} />
              <p className="mt-1 text-lg">{text}</p>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
