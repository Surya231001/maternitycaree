import { useState } from "react";

import { Panel, Pill, TriageBadge, inputCls } from "@/components/demo/kit";
import { btn, btnGhost } from "@/components/demo/btn";
import { LANGUAGE_LABEL, TRIAGE_LABEL, formatDateTime } from "@/domain/labels";
import { TRIAGE_CLASSES, type Alert, type SafetyReview } from "@/domain/types";
import { useDemo, run } from "@/domain/useDemo";

export function AlertCard({ alert }: { alert: Alert }) {
  const { state, me, store } = useDemo();
  const [reason, setReason] = useState("");
  const [rationale, setRationale] = useState("");
  const [decision, setDecision] = useState<SafetyReview["decision"]>("follow_up_required");
  const entry = state.symptoms.find((s) => s.id === alert.symptomEntryId);
  const pres = state.presentations.filter((p) => p.alertId === alert.id);
  const reviews = state.reviews.filter((r) => r.alertId === alert.id);
  const patient = state.patients.find((p) => p.id === alert.patientId);
  const name = (id: string) => state.personas.find((p) => p.id === id)?.name ?? id;
  const isEmergency = alert.triageClass === "emergency_now";

  return (
    <Panel className={isEmergency ? "border-2 border-destructive" : ""}>
      <div className="flex flex-wrap items-center gap-2">
        <strong>{patient?.displayName}</strong>
        <TriageBadge value={alert.triageClass} />
        <Pill>Priority: {alert.priority}</Pill>
        <Pill tone={alert.status === "closed" ? "ok" : "neutral"}>Status: {alert.status}</Pill>
      </div>
      {entry && (
        <p className="mt-2">
          “{entry.symptom}” — {entry.severity} (self-reported) · started{" "}
          {formatDateTime(entry.onsetAt)} · reported {formatDateTime(entry.recordedAt)}
          {entry.notes && (
            <span className="block text-sm text-muted-foreground">Notes: {entry.notes}</span>
          )}
        </p>
      )}
      <p className="mt-1 text-xs text-muted-foreground">
        Entered staff queue {formatDateTime(alert.queuePresentedAt)} — this is not evidence the
        patient saw any message.
      </p>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-semibold">
          Exact message shown to patient ({pres.length})
        </summary>
        {pres.map((p) => {
          const ack = state.messageAcks.find((a) => a.presentationId === p.id);
          return (
            <div key={p.id} className="mt-2 rounded-lg bg-muted p-3">
              <p>“{p.text}”</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Safety message, version {p.version} · {LANGUAGE_LABEL[p.language] ?? p.language} ·
                shown in the app {formatDateTime(p.presentedAt)} ·{" "}
                {ack
                  ? `patient confirmed reading ${formatDateTime(ack.at)}`
                  : "no reading confirmation"}
              </p>
            </div>
          );
        })}
      </details>

      {alert.status !== "closed" && (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <div>
            <label htmlFor={`tr-${alert.id}`} className="block text-sm font-semibold">
              Clinical triage class (your decision)
            </label>
            <select
              id={`tr-${alert.id}`}
              value={alert.triageClass ?? ""}
              onChange={(e) =>
                run(
                  () =>
                    store.setTriage(
                      me.id,
                      alert.id,
                      e.target.value as Alert["triageClass"] & string,
                    ),
                  "Triage recorded",
                )
              }
              className={inputCls}
            >
              <option value="" disabled>
                Choose…
              </option>
              {TRIAGE_CLASSES.map((t) => (
                <option key={t} value={t}>
                  {TRIAGE_LABEL[t]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={`pr-${alert.id}`} className="block text-sm font-semibold">
              Operational priority
            </label>
            <select
              id={`pr-${alert.id}`}
              value={alert.priority}
              onChange={(e) =>
                run(() => store.setPriority(me.id, alert.id, e.target.value as "standard"))
              }
              className={inputCls}
            >
              <option value="standard">Standard</option>
              <option value="expedite">Expedite</option>
            </select>
          </div>
          <div className="flex flex-wrap items-end gap-2 md:col-span-2">
            {alert.status === "open" && (
              <button
                className={btn}
                onClick={() => run(() => store.acknowledgeAlert(me.id, alert.id), "Acknowledged")}
              >
                Acknowledge
              </button>
            )}
            <input
              aria-label="Escalation reason"
              placeholder="Escalation reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className={`${inputCls} max-w-xs`}
            />
            <button
              className={btnGhost}
              onClick={() =>
                run(
                  () => store.escalateAlert(me.id, alert.id, reason),
                  "Escalation recorded (no message sent)",
                ) && setReason("")
              }
            >
              Record escalation
            </button>
          </div>
          <div className="space-y-2 rounded-lg border border-border p-3 md:col-span-2">
            <p className="text-sm font-semibold">Safety review (separate record)</p>
            <select
              aria-label="Review decision"
              value={decision}
              onChange={(e) => setDecision(e.target.value as SafetyReview["decision"])}
              className={inputCls}
            >
              <option value="follow_up_required">Follow-up required</option>
              <option value="no_further_action">No further action</option>
              <option value="escalated_offline">Escalated outside the app</option>
            </select>
            <textarea
              aria-label="Review rationale"
              placeholder="Rationale"
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
              className={inputCls}
              rows={2}
            />
            <div className="flex gap-2">
              <button
                className={btnGhost}
                onClick={() =>
                  run(
                    () => store.recordSafetyReview(me.id, alert.id, decision, rationale),
                    "Review saved",
                  ) && setRationale("")
                }
              >
                Save review
              </button>
              <button
                className={btn}
                onClick={() => run(() => store.closeAlert(me.id, alert.id), "Alert closed")}
              >
                Close alert
              </button>
            </div>
          </div>
        </div>
      )}
      {reviews.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm">
          {reviews.map((r) => (
            <li key={r.id}>
              Review by {name(r.reviewerId)}: <strong>{r.decision.replaceAll("_", " ")}</strong> —{" "}
              {r.rationale} ({formatDateTime(r.at)})
            </li>
          ))}
        </ul>
      )}
      <details className="mt-2 text-xs text-muted-foreground">
        <summary className="cursor-pointer">Lifecycle events</summary>
        <ul>
          {alert.events.map((e, i) => (
            <li key={i}>
              {formatDateTime(e.at)} — {e.type.replaceAll("_", " ")}
              {e.detail ? `: ${e.detail.replaceAll("_", " ")}` : ""} ({name(e.actorId)})
            </li>
          ))}
        </ul>
      </details>
    </Panel>
  );
}
