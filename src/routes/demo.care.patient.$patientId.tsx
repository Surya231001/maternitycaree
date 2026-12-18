import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { AlertCard } from "@/components/demo/AlertCard";
import { Empty, Field, PageHeader, Panel, Pill, inputCls } from "@/components/demo/kit";
import { btn, btnDanger, btnGhost } from "@/components/demo/btn";
import { PLAN_LABEL, formatDate, formatDateTime } from "@/domain/labels";
import { canViewPatient, currentDating } from "@/domain/store";
import type { CareException, DatingSource } from "@/domain/types";
import { useDemo, run } from "@/domain/useDemo";
import { demoHead } from "@/lib/demo-head";

export const Route = createFileRoute("/demo/care/patient/$patientId")({
  head: demoHead("Patient record", "Dating, care plan, exceptions, alerts and timeline."),
  component: PatientOverview,
});

function PatientOverview() {
  const { patientId } = Route.useParams();
  const { state, me, store } = useDemo();
  const [items, setItems] = useState("");
  if (!canViewPatient(state, me, patientId))
    return <Empty>You don't have access to this record. It isn't assigned to you.</Empty>;
  const p = state.patients.find((x) => x.id === patientId)!;
  const dating = p.kind === "mother" ? currentDating(state.dating, p.id) : null;
  const hasBaby = state.patients.some((x) => x.motherId === p.id && x.birthDate);
  const plans = state.carePlans
    .filter((c) => c.patientId === p.id)
    .sort((a, b) => b.version - a.version);
  const alerts = state.alerts.filter((a) => a.patientId === p.id);
  const timeline = state.audit.filter(
    (a) =>
      a.entityId === p.id ||
      alerts.some((al) => al.id === a.entityId) ||
      state.symptoms.some((sx) => sx.patientId === p.id && sx.id === a.entityId) ||
      state.appointments.some((ap) => ap.patientId === p.id && ap.id === a.entityId) ||
      plans.some((pl) => pl.id === a.entityId),
  );
  const name = (id: string) => state.personas.find((x) => x.id === id)?.name ?? id;

  return (
    <>
      <PageHeader
        title={p.displayName}
        intro={
          <span className="flex flex-wrap gap-2">
            <Pill>{p.kind}</Pill>
            {p.careException !== "none" && (
              <Pill tone="info">{p.careException.replace("_", " ")}</Pill>
            )}
            {p.sharingHold && <Pill tone="danger">Sharing on hold</Pill>}
            {p.bereavementReview && <Pill tone="warn">Bereavement review open</Pill>}
          </span>
        }
      />
      <div className="grid gap-4 lg:grid-cols-2">
        {p.kind === "mother" && !hasBaby && (
          <Panel title="Pregnancy dating">
            {dating ? (
              <>
                <p>
                  Current: <strong>{dating.record.source.replace("_", " ")}</strong> —{" "}
                  {formatDate(dating.record.anchorDate)}{" "}
                  {dating.confirmed ? (
                    <Pill tone="ok">Confirmed</Pill>
                  ) : (
                    <Pill tone="warn">Provisional</Pill>
                  )}
                </p>
                <details className="mt-2 text-sm">
                  <summary className="cursor-pointer font-semibold">
                    All sources ({dating.history.length})
                  </summary>
                  <ul>
                    {dating.history.map((d) => (
                      <li key={d.id}>
                        {d.source.replace("_", " ")} · {formatDate(d.anchorDate)} · by{" "}
                        {name(d.recordedBy)} · {formatDateTime(d.recordedAt)}
                      </li>
                    ))}
                  </ul>
                </details>
              </>
            ) : (
              <Empty>No dating recorded.</Empty>
            )}
            <form
              className="mt-3 grid gap-2 sm:grid-cols-3 sm:items-end"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                run(
                  () =>
                    store.recordDating(
                      me.id,
                      p.id,
                      f.get("src") as DatingSource,
                      f.get("date") as string,
                      f.get("note") as string,
                    ),
                  "Dating recorded",
                );
              }}
            >
              <Field label="Source" htmlFor="src">
                <select id="src" name="src" className={inputCls}>
                  <option value="ultrasound">Ultrasound due date</option>
                  <option value="clinician_confirmed">Clinician-confirmed due date</option>
                </select>
              </Field>
              <Field label="Due date" htmlFor="date">
                <input id="date" name="date" type="date" required className={inputCls} />
              </Field>
              <button className={btnGhost}>Record</button>
              <input type="hidden" name="note" value="" />
            </form>
          </Panel>
        )}
        <Panel title="Care plan">
          {plans.length === 0 && <Empty>No plan versions yet.</Empty>}
          <ul className="space-y-2">
            {plans.map((pl) => (
              <li key={pl.id} className="rounded-lg border border-border p-3">
                <p className="flex flex-wrap gap-2">
                  <strong>Version {pl.version}</strong>
                  <Pill tone={pl.status === "published" ? "ok" : "neutral"}>
                    {PLAN_LABEL[pl.status]}
                  </Pill>
                </p>
                <ul className="list-disc pl-5 text-sm">
                  {pl.items.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
                <p className="text-xs text-muted-foreground">
                  Author {name(pl.authorId)}
                  {pl.approverId && ` · approved by ${name(pl.approverId)}`}
                </p>
                <div className="mt-2 flex gap-2">
                  {pl.status === "draft" && (
                    <button
                      className={btnGhost}
                      onClick={() =>
                        run(() => store.submitCarePlan(me.id, pl.id), "Submitted for approval")
                      }
                    >
                      Submit for approval
                    </button>
                  )}
                  {pl.status === "pending_approval" && (
                    <button
                      className={btn}
                      onClick={() => run(() => store.approveCarePlan(me.id, pl.id), "Published")}
                    >
                      Approve & publish
                    </button>
                  )}
                  {pl.status === "published" && (
                    <button
                      className={btnGhost}
                      onClick={() => run(() => store.withdrawCarePlan(me.id, pl.id), "Withdrawn")}
                    >
                      Withdraw
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <form
            className="mt-3 space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (run(() => store.draftCarePlan(me.id, p.id, items.split("\n")), "Draft saved"))
                setItems("");
            }}
          >
            <Field
              label="New version (one item per line)"
              htmlFor="items"
              hint="Write only what you as clinician decide; no items are pre-filled."
            >
              <textarea
                id="items"
                value={items}
                onChange={(e) => setItems(e.target.value)}
                rows={3}
                className={inputCls}
              />
            </Field>
            <button className={btnGhost}>Save draft</button>
          </form>
        </Panel>
        <Panel title="Care exceptions">
          <p className="mb-2 text-sm text-muted-foreground">
            Pregnancy loss and stillbirth pause pregnancy and newborn reminders. No messages are
            sent.
          </p>
          <select
            aria-label="Care exception"
            value={p.careException}
            onChange={(e) =>
              run(
                () => store.setCareException(me.id, p.id, e.target.value as CareException),
                "Updated",
              )
            }
            className={inputCls}
          >
            <option value="none">None</option>
            <option value="pregnancy_loss">Pregnancy loss</option>
            <option value="stillbirth">Stillbirth</option>
            <option value="nicu">NICU</option>
            <option value="transfer">Transferred</option>
          </select>
          <div className="mt-4 rounded-lg border border-destructive p-3">
            <p className="text-sm font-semibold">Death of mother or child — open review</p>
            <p className="text-xs text-muted-foreground">
              Pauses all reminders and sharing for linked records. Sends nothing. Records are kept.
              Further steps need a second authorized person.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                className={btnDanger}
                onClick={() =>
                  confirm(
                    "Open a bereavement review for the mother? This pauses reminders and sharing.",
                  ) &&
                  run(
                    () =>
                      store.openBereavementReview(
                        me.id,
                        p.id,
                        "mother",
                        "Opened from patient overview",
                      ),
                    "Review opened",
                  )
                }
              >
                Mother
              </button>
              <button
                className={btnDanger}
                onClick={() =>
                  confirm(
                    "Open a bereavement review for the child? This pauses reminders and sharing.",
                  ) &&
                  run(
                    () =>
                      store.openBereavementReview(
                        me.id,
                        p.id,
                        "child",
                        "Opened from patient overview",
                      ),
                    "Review opened",
                  )
                }
              >
                Child
              </button>
            </div>
          </div>
        </Panel>
        <Panel title="Reminders">
          <ul className="space-y-1 text-sm">
            {state.reminders
              .filter((r) => r.patientId === p.id)
              .map((r) => (
                <li key={r.id}>
                  {r.title} —{" "}
                  {r.suppressed ? (
                    <Pill tone="warn">Paused ({r.suppressReason?.replaceAll("_", " ")})</Pill>
                  ) : (
                    <Pill>Active (nothing is sent in the demo)</Pill>
                  )}
                </li>
              ))}
          </ul>
        </Panel>
      </div>
      {alerts.length > 0 && (
        <>
          <h2 className="mt-8 mb-3 text-2xl">Alerts</h2>
          <div className="space-y-4">
            {alerts.map((a) => (
              <AlertCard key={a.id} alert={a} />
            ))}
          </div>
        </>
      )}
      <Panel title="Timeline" className="mt-6">
        {timeline.length === 0 ? (
          <Empty>No events yet.</Empty>
        ) : (
          <ul className="space-y-1 text-sm">
            {timeline.map((t) => (
              <li key={t.id}>
                {formatDateTime(t.at)} — {t.action.replaceAll("_", " ")} ({name(t.actorId)})
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
