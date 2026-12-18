import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { Empty, PageHeader, Panel, Pill, RequireRole, inputCls } from "@/components/demo/kit";
import { btn, btnGhost } from "@/components/demo/btn";
import { todayOf } from "@/domain/dates";
import { APPT_KIND_LABEL, APPT_LABEL, APPT_TONE, formatDate } from "@/domain/labels";
import { isOverdue } from "@/domain/pregnancy";
import { isUnconfirmed } from "@/domain/store";
import { useDemo, run } from "@/domain/useDemo";
import { demoHead } from "@/lib/demo-head";

export const Route = createFileRoute("/demo/ops")({
  head: demoHead("Operations", "Appointment requests, follow-up tasks and escalations."),
  component: () => (
    <RequireRole roles={["operations"]}>
      <Ops />
    </RequireRole>
  ),
});

const PAGE = 5;

function Ops() {
  const { state, me, store } = useDemo();
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(0);
  const today = todayOf();
  const pname = (id: string) => state.patients.find((p) => p.id === id)?.displayName;
  const appts = state.appointments
    .filter((a) => filter === "all" || a.status === filter)
    .sort((a, b) => a.preferredDate.localeCompare(b.preferredDate));
  const pages = Math.max(1, Math.ceil(appts.length / PAGE));
  // Clamp: the list can shrink under the current page when a request changes status.
  const current = Math.min(page, pages - 1);
  const shown = appts.slice(current * PAGE, current * PAGE + PAGE);
  const tasks = state.tasks.filter((t) => t.owner === "operations");
  const escalated = state.alerts.filter((a) => a.status === "escalated");
  return (
    <>
      <PageHeader
        title="Operations"
        intro="Appointments, tasks and escalations. Clinical triage is decided by clinicians and can't be changed here."
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Panel>
          <p className="text-sm text-muted-foreground">Unconfirmed requests</p>
          <p className="text-3xl font-semibold">
            {state.appointments.filter(isUnconfirmed).length}
          </p>
        </Panel>
        <Panel>
          <p className="text-sm text-muted-foreground">Overdue tasks</p>
          <p className="text-3xl font-semibold">
            {tasks.filter((t) => isOverdue(t, today)).length}
          </p>
        </Panel>
        <Panel>
          <p className="text-sm text-muted-foreground">Escalations open</p>
          <p className="text-3xl font-semibold">{escalated.length}</p>
        </Panel>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="Appointment requests"
          actions={
            <select
              aria-label="Filter requests"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setPage(0);
              }}
              className={`${inputCls} max-w-56`}
            >
              <option value="all">All</option>
              <option value="requested">New</option>
              <option value="forwarded_to_scheduling">Sent to scheduling</option>
              <option value="confirmed_by_hospital">Confirmed</option>
              <option value="declined">Declined</option>
            </select>
          }
        >
          {shown.length === 0 ? (
            <Empty>No requests with this status.</Empty>
          ) : (
            <ul className="space-y-2">
              {shown.map((a) => (
                <li key={a.id} className="rounded-lg border border-border p-3">
                  <p>
                    <strong>{pname(a.patientId)}</strong> · {APPT_KIND_LABEL[a.kind]} ·{" "}
                    {formatDate(a.preferredDate)}
                  </p>
                  <p className="text-sm text-muted-foreground">{a.reason}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-2">
                    <Pill tone={APPT_TONE[a.status]}>{APPT_LABEL[a.status]}</Pill>
                    {a.confirmationRef && (
                      <span className="text-xs text-muted-foreground">
                        Reference {a.confirmationRef}
                      </span>
                    )}
                  </p>
                  {isUnconfirmed(a) && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {a.status === "requested" && (
                        <button
                          className={btnGhost}
                          onClick={() =>
                            run(() => store.forwardAppointment(me.id, a.id), "Sent to scheduling")
                          }
                        >
                          Send to scheduling
                        </button>
                      )}
                      <button
                        className={btn}
                        onClick={() =>
                          run(
                            () => store.confirmAppointment(me.id, a.id),
                            "Marked confirmed (simulated)",
                          )
                        }
                      >
                        Mark confirmed
                      </button>
                      <button
                        className={btnGhost}
                        onClick={() => run(() => store.declineAppointment(me.id, a.id), "Declined")}
                      >
                        Decline
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          {pages > 1 && (
            <div className="mt-3 flex items-center gap-2 text-sm">
              <button
                className={btnGhost}
                disabled={current === 0}
                onClick={() => setPage(current - 1)}
              >
                Previous
              </button>
              <span>
                Page {current + 1} of {pages}
              </span>
              <button
                className={btnGhost}
                disabled={current + 1 >= pages}
                onClick={() => setPage(current + 1)}
              >
                Next
              </button>
            </div>
          )}
        </Panel>
        <Panel title="Follow-up tasks">
          {tasks.length === 0 ? (
            <Empty>No tasks.</Empty>
          ) : (
            <ul className="space-y-2">
              {tasks.map((t) => (
                <li
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3"
                >
                  <span>
                    {t.title} · {pname(t.patientId)} · due {formatDate(t.due)}{" "}
                    {isOverdue(t, today) && <Pill tone="danger">Overdue</Pill>}
                    {t.status === "done" && <Pill tone="ok">Done</Pill>}
                  </span>
                  {t.status === "open" && (
                    <button
                      className={btnGhost}
                      onClick={() => run(() => store.completeTask(me.id, t.id), "Marked done")}
                    >
                      Mark done
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Escalation tracking" className="lg:col-span-2">
          {escalated.length === 0 ? (
            <Empty>No open escalations.</Empty>
          ) : (
            <ul className="space-y-2">
              {escalated.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-2">
                  <span>
                    {pname(a.patientId)} ·{" "}
                    {[...a.events].reverse().find((e) => e.type === "escalated")?.detail}
                  </span>
                  <select
                    aria-label={`Operational priority for ${pname(a.patientId)}`}
                    value={a.priority}
                    onChange={(e) =>
                      run(
                        () => store.setPriority(me.id, a.id, e.target.value as "standard"),
                        "Priority updated",
                      )
                    }
                    className={`${inputCls} max-w-40`}
                  >
                    <option value="standard">Standard</option>
                    <option value="expedite">Expedite</option>
                  </select>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
