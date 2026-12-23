import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { field, template } from "@/domain/care-foundation";
import {
  GUIDANCE,
  daysBetween,
  dueLabel,
  firstName,
  formatDay,
  istDate,
  missedSteps,
  nextStep,
  pregnancyWeeks,
  upcomingVisits,
  type CareRow,
} from "@/domain/care-view";
import { AT, useStory } from "@/lib/story";
import { useCare } from "./space";
import { DayVisitCard } from "./DayVisitCard";
import { Progress } from "./Progress";
import { DayLog } from "./DayLog";
import { BookVisit } from "./BookVisit";
import { Section, VisitItem } from "./bits";

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const isOpen = (r: CareRow) => ["saved", "seen"].includes(field(r, "status"));

/*
 * Requirement: Today answers three questions, in this order.
 * Has my doctor replied? What do I do if something feels wrong? What is next?
 */
export function PatientToday() {
  const { space: s } = useCare();
  const step = useStory();
  const guided = step !== null;
  const [booking, setBooking] = useState(false);
  const [notice, setNotice] = useState("");
  const today = s.today || istDate(new Date());
  const me = s.personas.find((p) => p.id === s.activeId);
  const first = firstName(me?.name ?? "");
  const pregnancy = s.pregnancies.find((p) => field(p, "patient_id") === s.activeId);
  const status = pregnancy ? field(pregnancy, "status") : "";
  const doctor = s.care_team.find((m) => field(m, "assignment_role") === "owner");
  const doctorName = doctor ? field(doctor, "name") : "Your care team";

  if (status === "loss") {
    const loss = template(s, "loss");
    return (
      <section className="py-7">
        <h1 className="text-3xl leading-tight sm:text-4xl">
          {loss.title || "We’re sorry for your loss."}
        </h1>
        <p className="mt-4 text-lg">
          {loss.body || "Routine updates have stopped. Your care team will contact you personally."}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/demo/feel" search={{}} className="care-button care-button-primary">
            Something feels wrong
          </Link>
          <Link to="/demo/ask" search={{}} className="care-button care-button-quiet">
            Ask your care team
          </Link>
        </div>
      </section>
    );
  }

  const next = nextStep(s.care_steps);
  const missed = missedSteps(s.care_steps);
  const visit = upcomingVisits(s.appointments, today)[0];
  const weeks =
    status === "active" && field(pregnancy ?? {}, "due_date")
      ? pregnancyWeeks(field(pregnancy ?? {}, "due_date"), today)
      : undefined;
  const provisional = pregnancy ? field(pregnancy, "dating_status") === "provisional" : false;
  const child = s.children[0];
  const visitChild = visit && s.children.find((c) => field(c, "id") === field(visit, "child_id"));
  const reports = [...s.my_reports].sort((a, b) =>
    field(b, "reported_at").localeCompare(field(a, "reported_at")),
  );
  const urgent = reports.some((r) => field(r, "urgency") === "urgent" && isOpen(r));
  // The latest report, plus anything still waiting for a reply. Older answered ones are folded away.
  const current = reports.filter((r, i) => i === 0 || isOpen(r));
  const earlier = reports.filter((r) => !current.includes(r));
  const report = (r: CareRow) => (
    <li key={field(r, "id")} className="rounded-2xl border border-border bg-card p-5">
      <p className="text-lg font-semibold">
        {sentence(field(r, "symptom"))}, {formatDay(istDate(field(r, "reported_at")))}
      </p>
      {field(r, "reply") ? (
        <>
          <p className="mt-3 text-muted-foreground">{doctorName} replied:</p>
          <p className="mt-1 text-lg">{field(r, "reply")}</p>
        </>
      ) : (
        <p className="mt-1 text-muted-foreground">
          {field(r, "status") === "seen"
            ? "Your care team has seen this and will reply here."
            : isOpen(r)
              ? "Sent. Waiting for your care team to reply."
              : "Closed by your care team."}
        </p>
      )}
    </li>
  );
  return (
    <>
      <section className="py-7">
        <h1 className="text-3xl leading-tight sm:text-4xl">Hello, {first}.</h1>
        <p className="mt-2 text-xl">
          {weeks !== undefined &&
            (provisional
              ? `You’re about ${weeks} weeks pregnant.`
              : `You’re ${weeks} weeks pregnant.`)}
          {status === "postpartum" &&
            child &&
            `${daysBetween(field(child, "birth_date"), today)} days since ${field(child, "name")} was born.`}
        </p>
        {provisional && (
          <p className="mt-3 text-lg text-muted-foreground">
            Your plan appears here once your care team confirms your due date.
          </p>
        )}
        {urgent && (
          <div
            role="alert"
            className="mt-5 rounded-2xl bg-destructive p-6 text-destructive-foreground"
          >
            <h2 className="text-2xl">{GUIDANCE.urgent.title}</h2>
            <p className="mt-2 text-lg">{GUIDANCE.urgent.body}</p>
          </div>
        )}
        {step === AT.choose && (
          <ul className="mt-5 grid gap-3">
            {reports
              .filter((r) => field(r, "reply"))
              .slice(0, 1)
              .map(report)}
          </ul>
        )}
        {step === AT.home && <Progress />}
        <DayVisitCard guided={guided} />
        {!guided && <Progress />}
        {!guided && current.length > 0 && (
          <ul className="mt-5 grid gap-3">{current.map(report)}</ul>
        )}
        {!guided && (
          <div className="mt-6">
            <Link
              to="/demo/feel"
              search={{}}
              className="care-button care-button-primary min-h-14 w-full px-7 text-lg sm:w-auto"
            >
              Something feels wrong
            </Link>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="care-button care-button-quiet" onClick={() => setBooking(true)}>
                Book a visit
              </button>
              <Link to="/demo/ask" search={{}} className="care-button care-button-quiet">
                Ask the assistant
              </Link>
            </div>
            <p role="status" className="mt-3 font-semibold text-primary">
              {notice}
            </p>
            {booking && <BookVisit onClose={() => setBooking(false)} onDone={setNotice} />}
          </div>
        )}
      </section>

      {!guided && (next || visit || missed.length > 0) && (
        <Section title="What’s next">
          {missed.map((m) => (
            <p
              key={field(m, "id")}
              className="mb-4 rounded-2xl bg-accent p-4 text-accent-foreground"
            >
              Your {field(m, "title")} {dueLabel(field(m, "due_end"), today)} and hasn’t happened
              yet. Tap Book a visit to choose a time.
            </p>
          ))}
          {next && (
            <>
              <h3 className="font-sans text-lg font-semibold">
                {field(next, "title")}, {dueLabel(field(next, "due_end"), today)}
              </h3>
              <p className="mt-1 text-muted-foreground">{field(next, "reason")}</p>
            </>
          )}
          {visit && (
            <ul className={next ? "mt-3 border-t border-border" : ""}>
              <VisitItem
                visit={visit}
                {...(visitChild ? { who: field(visitChild, "name") } : {})}
              />
            </ul>
          )}
          <Link to="/demo/plan" search={{}} className="care-button care-button-quiet mt-3">
            See your plan <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </Section>
      )}

      {!guided && <DayLog title="Your day" />}
      {!guided && (
        <section className="border-t border-border py-6">
          {earlier.length > 0 && (
            <details className="mb-4">
              <summary className="cursor-pointer py-2 font-semibold text-primary">
                Earlier reports ({earlier.length})
              </summary>
              <ul className="mt-3 grid gap-3">{earlier.map(report)}</ul>
            </details>
          )}
          <p>
            <span className="font-semibold">{doctorName}</span> looks after you at{" "}
            {field(s.clinic, "name")}.
          </p>
          <Link
            to="/demo/profile"
            search={{}}
            className="inline-flex min-h-11 items-center font-semibold text-primary underline"
          >
            Contact and sharing
          </Link>
        </section>
      )}
    </>
  );
}
