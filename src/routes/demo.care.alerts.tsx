import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { AlertCard } from "@/components/demo/AlertCard";
import { Empty, Gated, PageHeader, inputCls } from "@/components/demo/kit";
import { TRIAGE_LABEL } from "@/domain/labels";
import { canViewPatient } from "@/domain/store";
import { TRIAGE_CLASSES } from "@/domain/types";
import { useDemo } from "@/domain/useDemo";

export const Route = createFileRoute("/demo/care/alerts")({ component: Alerts });

const RANK = {
  emergency_now: 0,
  urgent_clinical_contact: 1,
  non_urgent_review: 2,
  routine: 3,
} as const;

function Alerts() {
  const { state, me } = useDemo();
  const [status, setStatus] = useState("active");
  const [triage, setTriage] = useState("all");
  const list = state.alerts
    .filter((a) => canViewPatient(state, me, a.patientId))
    .filter((a) =>
      status === "active" ? a.status !== "closed" : status === "all" || a.status === status,
    )
    .filter(
      (a) =>
        triage === "all" ||
        (triage === "unassessed" ? a.triageClass === null : a.triageClass === triage),
    )
    .sort(
      (a, b) =>
        (a.triageClass === null ? -1 : RANK[a.triageClass]) -
          (b.triageClass === null ? -1 : RANK[b.triageClass]) ||
        a.createdAt.localeCompare(b.createdAt),
    );
  return (
    <>
      <PageHeader
        title="Safety alert queue"
        intro="Every patient entry lands here unassessed. Triage class is set only by a clinician."
      />
      <Gated>
        Automatic rules are inactive pending clinical approval. Nothing here is auto-triaged, and no
        alert is delivered outside this screen.
      </Gated>
      <div className="my-4 flex flex-wrap gap-3">
        <select
          aria-label="Filter status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className={`${inputCls} max-w-48`}
        >
          <option value="active">Active</option>
          <option value="open">Open</option>
          <option value="acknowledged">Acknowledged</option>
          <option value="escalated">Escalated</option>
          <option value="closed">Closed</option>
          <option value="all">All</option>
        </select>
        <select
          aria-label="Filter triage"
          value={triage}
          onChange={(e) => setTriage(e.target.value)}
          className={`${inputCls} max-w-56`}
        >
          <option value="all">All triage classes</option>
          <option value="unassessed">Not yet assessed</option>
          {TRIAGE_CLASSES.map((t) => (
            <option key={t} value={t}>
              {TRIAGE_LABEL[t]}
            </option>
          ))}
        </select>
      </div>
      {list.length === 0 ? (
        <Empty>No alerts match. Try logging a symptom as a patient persona.</Empty>
      ) : (
        <div className="space-y-4">
          {list.map((a) => (
            <AlertCard key={a.id} alert={a} />
          ))}
        </div>
      )}
    </>
  );
}
