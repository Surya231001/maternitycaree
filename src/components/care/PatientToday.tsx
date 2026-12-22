import { Link } from "@tanstack/react-router";
import { ArrowRight, HeartPulse } from "lucide-react";
import { field, template } from "@/domain/care-foundation";
import {
  GUIDANCE,
  REPORT_STATUS,
  daysBetween,
  dueLabel,
  firstName,
  formatDay,
  greeting,
  istDate,
  istHour,
  missedSteps,
  nextStep,
  pregnancyWeeks,
  upcomingVisits,
} from "@/domain/care-view";
import { useCare } from "./space";
import { LatestReadings } from "./HealthRecord";
import { CareTeam, Eyebrow, Pill, Section, VisitItem } from "./bits";

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Original decorative mark: how far along the pregnancy is, out of 40 weeks. */
function WeeksRing({ weeks }: { weeks: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 128 128" className="size-28 shrink-0 sm:size-32" aria-hidden="true">
      <circle cx="64" cy="64" r={r} fill="none" stroke="var(--secondary)" strokeWidth="12" />
      <circle
        cx="64"
        cy="64"
        r={r}
        fill="none"
        stroke="var(--primary)"
        strokeWidth="12"
        strokeLinecap="round"
        strokeDasharray={`${(Math.min(weeks, 40) / 40) * c} ${c}`}
        transform="rotate(-90 64 64)"
      />
      <circle cx="64" cy="12" r="7" fill="var(--accent)" stroke="var(--accent-foreground)" />
      <text
        x="64"
        y="72"
        textAnchor="middle"
        fontSize="34"
        fontFamily="var(--font-display)"
        fill="var(--foreground)"
      >
        {weeks}
      </text>
    </svg>
  );
}

export function PatientToday() {
  const { space: s } = useCare();
  const today = s.today || istDate(new Date());
  const me = s.personas.find((p) => p.id === s.activeId);
  const first = firstName(me?.name ?? "");
  const pregnancy = s.pregnancies.find((p) => field(p, "patient_id") === s.activeId);
  const status = pregnancy ? field(pregnancy, "status") : "";
  const openTasks = s.tasks.filter((t) => field(t, "status") !== "done");
  const staffName = (id: string) => s.personas.find((p) => p.id === id)?.name ?? "Your care team";
  const team = (
    <Section title="Your care team is working on">
      <ul className="divide-y divide-border">
        {openTasks.map((t) => (
          <li key={field(t, "id")} className="py-3">
            <p className="font-semibold">{field(t, "title")}</p>
            <p className="text-muted-foreground">
              {staffName(field(t, "owner_id"))} · {dueLabel(istDate(field(t, "due_at")), today)}
            </p>
          </li>
        ))}
      </ul>
    </Section>
  );

  if (status === "loss") {
    const loss = template(s, "loss");
    return (
      <>
        <section className="grid gap-8 py-7 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <h1 className="text-3xl leading-tight sm:text-4xl">
              {loss.title || "We’re sorry for your loss."}
            </h1>
            <p className="mt-4 text-lg">
              {loss.body ||
                "Routine updates have stopped. Your care team will contact you personally."}
            </p>
            <Link to="/demo/feel" search={{}} className="care-button care-button-primary mt-6 mr-3">
              <HeartPulse size={20} aria-hidden="true" /> Tell us how you feel
            </Link>
            <Link to="/demo/ask" search={{}} className="care-button care-button-quiet mt-6">
              Save a question for your care team <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <CareTeam space={s} />
        </section>
        {openTasks.length > 0 && team}
      </>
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
  const childName = (id: string) => {
    const child = s.children.find((c) => field(c, "id") === id);
    return child ? field(child, "name") : undefined;
  };
  // Until someone answers an urgent report, going for care comes before everything else on this screen.
  const urgent = s.my_reports.some(
    (r) => field(r, "urgency") === "urgent" && ["saved", "seen"].includes(field(r, "status")),
  );
  return (
    <>
      {urgent && (
        <section
          role="alert"
          className="mt-4 rounded-2xl bg-destructive p-6 text-destructive-foreground"
        >
          <h2 className="text-2xl">You sent an urgent report. {GUIDANCE.urgent.title}</h2>
          <p className="mt-2 text-lg">{GUIDANCE.urgent.body}</p>
        </section>
      )}
      <section className="grid gap-8 py-7 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <Eyebrow>Today · {formatDay(today)}</Eyebrow>
          <div className="mt-3 flex items-center gap-5">
            {weeks !== undefined && <WeeksRing weeks={weeks} />}
            <div className="min-w-0">
              <h1 className="text-3xl leading-tight sm:text-4xl">
                {greeting(istHour(new Date()))}, {first}.
              </h1>
              {weeks !== undefined && (
                <p className="mt-2 text-xl">
                  {provisional ? `You’re about ${weeks} weeks.` : `You’re ${weeks} weeks.`}
                </p>
              )}
              {status === "postpartum" && s.children[0] && (
                <p className="mt-2 text-xl">
                  {daysBetween(field(s.children[0], "birth_date"), today)} days since birth.
                </p>
              )}
            </div>
          </div>
          {provisional && (
            <p className="mt-4 text-lg text-muted-foreground">
              Your due date needs confirmation. Your plan appears once your care team confirms it.
            </p>
          )}
          {next && (
            <p className="mt-5 text-lg">
              Next: {field(next, "title")}, {dueLabel(field(next, "due_end"), today)}.
            </p>
          )}
          {next && <p className="mt-1 text-muted-foreground">{field(next, "reason")}</p>}
          {missed.map((m) => (
            <p
              key={field(m, "id")}
              className="mt-4 rounded-2xl bg-accent p-4 text-accent-foreground"
            >
              Your {field(m, "title")} {dueLabel(field(m, "due_end"), today)} and hasn’t happened
              yet. You can ask for a new time in Plan.
            </p>
          ))}
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/demo/feel"
              search={{}}
              className="care-button care-button-primary min-h-14 px-7 text-lg"
            >
              <HeartPulse size={20} aria-hidden="true" /> Tell us how you feel
            </Link>
            <Link to="/demo/plan" search={{}} className="care-button care-button-quiet min-h-14">
              See your plan <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <CareTeam space={s} />
      </section>

      {s.readings.length > 0 && (
        <Section
          title="Your health"
          aside={
            <Link to="/demo/health" search={{}} className="font-semibold text-primary underline">
              Add a reading
            </Link>
          }
        >
          <LatestReadings space={s} patientId={s.activeId} />
        </Section>
      )}

      {visit && (
        <Section
          title="Your next visit"
          aside={
            <Link to="/demo/plan" search={{}} className="font-semibold text-primary underline">
              All visits
            </Link>
          }
        >
          <ul>
            <VisitItem
              visit={visit}
              {...(childName(field(visit, "child_id"))
                ? { who: childName(field(visit, "child_id"))! }
                : {})}
            />
          </ul>
        </Section>
      )}

      {s.my_reports.length > 0 && (
        <Section title="Your reports">
          <ul className="divide-y divide-border">
            {s.my_reports.map((report) => (
              <li key={field(report, "id")} className="py-4">
                <div className="flex flex-wrap items-center gap-3">
                  <p className="text-lg font-semibold">
                    {sentence(field(report, "symptom"))} · {field(report, "severity")}
                  </p>
                  <Pill tone={field(report, "status") === "saved" ? "quiet" : "teal"}>
                    {REPORT_STATUS[field(report, "status")] ?? field(report, "status")}
                  </Pill>
                </div>
                <p className="mt-1 text-muted-foreground">
                  Reported {formatDay(istDate(field(report, "reported_at")))}
                </p>
                {field(report, "reply") && (
                  <p className="mt-3 rounded-2xl bg-secondary p-4">
                    <span className="font-semibold">From your care team: </span>
                    {field(report, "reply")}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {openTasks.length > 0 && team}
    </>
  );
}
