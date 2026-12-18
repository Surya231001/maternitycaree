import { createFileRoute, Link } from "@tanstack/react-router";
import { Phone } from "lucide-react";

import { Empty, Panel, PageHeader, Pill } from "@/components/demo/kit";
import { btnGhost } from "@/components/demo/btn";
import { addDays, todayOf } from "@/domain/dates";
import { ageSinceBirth, patientTodos, pregnancyStatus } from "@/domain/pregnancy";
import { formatDate } from "@/domain/labels";
import { useDemo, run } from "@/domain/useDemo";
import { demoHead } from "@/lib/demo-head";

export const Route = createFileRoute("/demo/patient/")({
  head: demoHead("Patient home", "Due date, to-dos and next steps for the patient."),
  component: PatientHome,
});

const SOURCE = {
  lmp: "Your last period date (self-reported)",
  ultrasound: "Ultrasound (recorded by clinician)",
  clinician_confirmed: "Confirmed by your clinician",
};

function PatientHome() {
  const { state, me, store } = useDemo();
  const pid = me.patientId!;
  const rec = state.patients.find((p) => p.id === pid)!;
  const today = todayOf();
  const preg = pregnancyStatus(state.dating, pid, today);
  const tasks = patientTodos(state, pid, today);
  const babies = state.patients.filter((p) => p.motherId === pid && p.birthDate);
  return (
    <>
      <PageHeader
        title={`Hello, ${rec.displayName.split(" ")[0]}`}
        intro={
          babies.length > 0
            ? "Your recovery, your baby and your next steps in one place."
            : "Your pregnancy, plan and next steps in one place."
        }
      />
      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border-2 border-destructive bg-card p-4">
        <Phone className="size-5 text-destructive" aria-hidden />
        <p className="font-semibold">
          Emergency? Call{" "}
          <a href="tel:112" className="underline">
            112
          </a>{" "}
          now. This app is not monitored in real time.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {babies.length > 0 && (
          <Panel title="After birth">
            <ul className="space-y-3">
              {babies.map((b) => {
                const age = ageSinceBirth(b.birthDate!, today);
                return (
                  <li key={b.id}>
                    <p className="text-sm text-muted-foreground">{b.displayName}</p>
                    {age && (
                      <p className="text-2xl font-semibold">
                        {age.weeks} weeks {age.days} days since birth
                      </p>
                    )}
                    <p>Born {formatDate(b.birthDate!)}</p>
                  </li>
                );
              })}
            </ul>
          </Panel>
        )}
        {babies.length === 0 && (
          <Panel
            title="Your pregnancy"
            actions={
              preg &&
              (preg.provisional ? (
                <Pill tone="warn">Provisional — not yet confirmed by a clinician</Pill>
              ) : (
                <Pill tone="ok">Confirmed by your clinician</Pill>
              ))
            }
          >
            {!preg ? (
              <Empty>No dating recorded yet. Your clinician will confirm your due date.</Empty>
            ) : (
              <div className="space-y-3">
                {preg.gestationalAge ? (
                  <p className="text-2xl font-semibold">
                    {preg.gestationalAge.weeks} weeks {preg.gestationalAge.days} days
                  </p>
                ) : (
                  <p className="font-semibold">
                    These dates don't give a pregnancy week for today. Please ask your clinician to
                    check them.
                  </p>
                )}
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  {preg.gestationalAge && (
                    <div>
                      <dt className="text-muted-foreground">Trimester</dt>
                      <dd className="text-base font-semibold">
                        {["First", "Second", "Third"][preg.gestationalAge.trimester - 1]}
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-muted-foreground">
                      {preg.provisional ? "Estimated due date (provisional)" : "Estimated due date"}
                    </dt>
                    <dd className="text-base font-semibold">{formatDate(preg.dueDate)}</dd>
                  </div>
                </dl>
                <p className="text-sm text-muted-foreground">Based on: {SOURCE[preg.source]}</p>
              </div>
            )}
            {(!preg || preg.provisional) && (
              <form
                className="mt-4 flex flex-wrap items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const v = new FormData(e.currentTarget).get("lmp") as string;
                  run(
                    () => store.recordDating(me.id, pid, "lmp", v, "Self-reported"),
                    "Saved. Your clinician will review it.",
                  );
                }}
              >
                <div>
                  <label htmlFor="lmp" className="block text-sm font-semibold">
                    Update last period date
                  </label>
                  <input
                    id="lmp"
                    name="lmp"
                    type="date"
                    required
                    className="min-h-11 rounded-lg border border-input bg-background px-3"
                  />
                </div>
                <button className={btnGhost}>Save</button>
              </form>
            )}
          </Panel>
        )}
        <Panel title="Your to-dos">
          {tasks.length === 0 ? (
            <Empty>Nothing to do right now.</Empty>
          ) : (
            <ul className="space-y-2">
              {tasks.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border p-3"
                >
                  <span className={t.status === "done" ? "line-through text-muted-foreground" : ""}>
                    {t.title}{" "}
                    <span className="text-xs text-muted-foreground">· due {formatDate(t.due)}</span>{" "}
                    {t.overdue && <Pill tone="danger">Overdue</Pill>}
                  </span>
                  {t.status === "open" && (
                    <button
                      className={btnGhost}
                      onClick={() => run(() => store.completeTask(me.id, t.id), "Marked done")}
                    >
                      Done
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Quick actions" className="md:col-span-2">
          <div className="flex flex-wrap gap-2">
            <Link to="/demo/patient/symptoms" className={btnGhost}>
              Log a symptom
            </Link>
            <Link to="/demo/patient/appointments" className={btnGhost}>
              Request an appointment
            </Link>
            <Link to="/demo/patient/plan" className={btnGhost}>
              View care plan
            </Link>
            <Link to="/demo/patient/help" className={btnGhost}>
              What this app can't do
            </Link>
          </div>
        </Panel>
      </div>
    </>
  );
}
