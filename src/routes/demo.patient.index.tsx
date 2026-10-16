import { createFileRoute, Link } from "@tanstack/react-router";
import { Phone } from "lucide-react";

import { Empty, Panel, PageHeader, Pill } from "@/components/demo/kit";
import { btnGhost } from "@/components/demo/btn";
import { currentDating } from "@/domain/store";
import { formatDate } from "@/domain/labels";
import { useDemo, run } from "@/domain/useDemo";

export const Route = createFileRoute("/demo/patient/")({ component: PatientHome });

const SOURCE = {
  lmp: "Your last period date (self-reported)",
  ultrasound: "Ultrasound (recorded by clinician)",
  clinician_confirmed: "Confirmed by your clinician",
};

function PatientHome() {
  const { state, me, store } = useDemo();
  const pid = me.patientId!;
  const rec = state.patients.find((p) => p.id === pid)!;
  const dating = currentDating(state.dating, pid);
  const tasks = state.tasks.filter((t) => t.patientId === pid && t.owner === "patient");
  const week =
    dating?.confirmed &&
    (() => {
      const days = 280 - Math.round((Date.parse(dating.record.anchorDate) - Date.now()) / 86400000);
      return days >= 0 ? `${Math.floor(days / 7)} weeks ${days % 7} days` : null;
    })();
  return (
    <>
      <PageHeader
        title={`Hello, ${rec.displayName.split(" ")[0]}`}
        intro="Your pregnancy, plan and next steps in one place."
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
        <Panel title="Pregnancy dating">
          {!dating ? (
            <Empty>No dating recorded yet. Your clinician will confirm your due date.</Empty>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                Source: {SOURCE[dating.record.source]}
              </p>
              {dating.confirmed ? (
                <>
                  <p className="text-2xl font-semibold">
                    Due {formatDate(dating.record.anchorDate)}
                  </p>
                  {week && <p>{week} (from the clinician-confirmed due date)</p>}
                </>
              ) : (
                <>
                  <p>
                    {dating.record.source === "lmp" ? "Last period: " : "Ultrasound due date: "}
                    {formatDate(dating.record.anchorDate)}
                  </p>
                  <Pill tone="warn">Provisional — awaiting clinician confirmation</Pill>
                </>
              )}
            </div>
          )}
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
        </Panel>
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
                    <span className="text-xs text-muted-foreground">· due {formatDate(t.due)}</span>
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
