import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { Empty, PageHeader, Panel, Pill, inputCls } from "@/components/demo/kit";
import { currentDating, visiblePatients } from "@/domain/store";
import { useDemo } from "@/domain/useDemo";

export const Route = createFileRoute("/demo/care/")({ component: Worklist });

function Worklist() {
  const { state, me } = useDemo();
  const [q, setQ] = useState("");
  const list = visiblePatients(state, me).filter((p) =>
    p.displayName.toLowerCase().includes(q.toLowerCase()),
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
    </>
  );
}
