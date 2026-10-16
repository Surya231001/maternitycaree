import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import {
  Empty,
  Gated,
  PageHeader,
  Panel,
  Pill,
  RequireRole,
  inputCls,
} from "@/components/demo/kit";
import { btn, btnGhost } from "@/components/demo/btn";
import { APPT_LABEL, formatDate } from "@/domain/labels";
import { useDemo, run } from "@/domain/useDemo";

export const Route = createFileRoute("/demo/ops")({
  component: () => (
    <RequireRole roles={["operations"]}>
      <Ops />
    </RequireRole>
  ),
});

const PAGE = 5;

function Ops() {
  const { state, me, store } = useDemo();
  const [filter, setFilter] = useState("requested");
  const [page, setPage] = useState(0);
  const today = new Date().toISOString().slice(0, 10);
  const pname = (id: string) => state.patients.find((p) => p.id === id)?.displayName;
  const appts = state.appointments
    .filter((a) => filter === "all" || a.status === filter)
    .sort((a, b) => a.preferredDate.localeCompare(b.preferredDate));
  const shown = appts.slice(page * PAGE, page * PAGE + PAGE);
  const tasks = state.tasks.filter((t) => t.owner === "operations");
  const escalated = state.alerts.filter((a) => a.status === "escalated");
  return (
    <>
      <PageHeader
        title="Operations"
        intro="Workflow status only. Clinical triage is shown for awareness and can't be changed here."
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Panel>
          <p className="text-sm text-muted-foreground">Pending requests</p>
          <p className="text-3xl font-semibold">
            {state.appointments.filter((a) => a.status === "requested").length}
          </p>
        </Panel>
        <Panel>
          <p className="text-sm text-muted-foreground">Overdue tasks</p>
          <p className="text-3xl font-semibold">
            {tasks.filter((t) => t.status === "open" && t.due < today).length}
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
              <option value="requested">New</option>
              <option value="forwarded_to_scheduling">Sent to scheduling</option>
              <option value="declined">Declined</option>
              <option value="all">All</option>
            </select>
          }
        >
          <Gated>Scheduling system not connected — requests can't be marked confirmed.</Gated>
          {shown.length === 0 ? (
            <div className="mt-3">
              <Empty>No requests.</Empty>
            </div>
          ) : (
            <ul className="mt-3 space-y-2">
              {shown.map((a) => (
                <li key={a.id} className="rounded-lg border border-border p-3">
                  <p>
                    <strong>{pname(a.patientId)}</strong> · {a.kind} · {formatDate(a.preferredDate)}
                  </p>
                  <p className="text-sm text-muted-foreground">{a.reason || "No reason given"}</p>
                  <Pill tone="warn">{APPT_LABEL[a.status]}</Pill>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {a.status === "requested" && (
                      <button
                        className={btn}
                        onClick={() =>
                          run(() => store.forwardAppointment(me.id, a.id), "Sent to scheduling")
                        }
                      >
                        Send to scheduling
                      </button>
                    )}
                    {a.status !== "declined" && (
                      <button
                        className={btnGhost}
                        onClick={() => run(() => store.declineAppointment(me.id, a.id), "Declined")}
                      >
                        Decline
                      </button>
                    )}
                    <button
                      className={btnGhost}
                      onClick={() => run(() => store.confirmAppointment(me.id, a.id))}
                    >
                      Mark confirmed
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {appts.length > PAGE && (
            <div className="mt-3 flex items-center gap-2 text-sm">
              <button className={btnGhost} disabled={page === 0} onClick={() => setPage(page - 1)}>
                Previous
              </button>
              <span>
                Page {page + 1} of {Math.ceil(appts.length / PAGE)}
              </span>
              <button
                className={btnGhost}
                disabled={(page + 1) * PAGE >= appts.length}
                onClick={() => setPage(page + 1)}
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
                    {t.status === "open" && t.due < today && <Pill tone="danger">Overdue</Pill>}
                    {t.status === "done" && <Pill tone="ok">Done</Pill>}
                  </span>
                  {t.status === "open" && (
                    <button
                      className={btnGhost}
                      onClick={() => run(() => store.completeTask(me.id, t.id), "Done")}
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
                  {pname(a.patientId)} · priority <strong>{a.priority}</strong>
                  <select
                    aria-label="Operational priority"
                    value={a.priority}
                    onChange={(e) =>
                      run(() => store.setPriority(me.id, a.id, e.target.value as "standard"))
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
