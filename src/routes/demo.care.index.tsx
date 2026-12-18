import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { Empty, PageHeader, Panel, Pill, inputCls } from "@/components/demo/kit";
import { currentDating, visiblePatients } from "@/domain/store";
import { useDemo, run } from "@/domain/useDemo";
import { demoHead } from "@/lib/demo-head";
import { btnGhost } from "@/components/demo/btn";
import { todayOf } from "@/domain/dates";
import { formatDate } from "@/domain/labels";
import { isOverdue } from "@/domain/pregnancy";

export const Route = createFileRoute("/demo/care/")({
  head: demoHead("Clinician worklist", "Assigned patients and follow-up tasks."),
  component: Worklist,
});

function Worklist() {
  const { state, me, store } = useDemo();
  const [q, setQ] = useState("");
  const list = visiblePatients(state, me).filter((p) =>
    p.displayName.toLowerCase().includes(q.toLowerCase()),
  );
  const today = todayOf();
  const tasks = state.tasks.filter(
    (t) => t.owner === "clinician" && me.assignedPatientIds?.includes(t.patientId),
  );
  return (
    <>
      <PageHeader title="Assigned patients" intro="Only records assigned to you are listed." />
      <label htmlFor="q" className="sr-only">
        Search patients
      </label>
      <input
        id="q"
        placeholder="Search by name"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className={`${inputCls} mb-4 max-w-sm`}
      />
      {list.length === 0 ? (
        <Empty>No matching assigned patients.</Empty>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((p) => {
            const open = state.alerts.filter(
              (a) => a.patientId === p.id && a.status !== "closed",
            ).length;
            const d = p.kind === "mother" ? currentDating(state.dating, p.id) : null;
            return (
              <Panel key={p.id}>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to="/demo/care/patient/$patientId"
                    params={{ patientId: p.id }}
                    className="text-lg font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    {p.displayName}
                  </Link>
                  <Pill>{p.kind}</Pill>
                  {p.careException !== "none" && (
                    <Pill tone="info">{p.careException.replace("_", " ")}</Pill>
                  )}
                  {p.sharingHold && <Pill tone="danger">Sharing on hold</Pill>}
                  {p.bereavementReview && <Pill tone="warn">Bereavement review</Pill>}
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  {open} open alert{open === 1 ? "" : "s"}
                  {d &&
                    ` · dating: ${d.confirmed ? "confirmed" : `provisional (${d.record.source})`}`}
                </p>
              </Panel>
            );
          })}
        </div>
      )}
      <Panel title="Your follow-up tasks" className="mt-4">
        {tasks.length === 0 ? (
          <Empty>No follow-up tasks.</Empty>
        ) : (
          <ul className="space-y-2">
            {tasks.map((t) => (
              <li
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3"
              >
                <span>
                  {t.title} · {state.patients.find((p) => p.id === t.patientId)?.displayName} · due{" "}
                  {formatDate(t.due)} {isOverdue(t, today) && <Pill tone="danger">Overdue</Pill>}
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
    </>
  );
}
