import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";

import {
  Empty,
  Field,
  Panel,
  PageHeader,
  Pill,
  TriageBadge,
  inputCls,
} from "@/components/demo/kit";
import { btn, btnGhost } from "@/components/demo/btn";
import { isoToIstLocal, istLocalToIso } from "@/domain/dates";
import { hasActiveConsent } from "@/domain/store";
import { formatDateTime } from "@/domain/labels";
import type { MessagePresentation, SelfReportedSeverity } from "@/domain/types";
import { useDemo, run } from "@/domain/useDemo";
import { demoHead } from "@/lib/demo-head";

export const Route = createFileRoute("/demo/patient/symptoms")({
  head: demoHead("Symptoms", "Log a symptom and see what a clinician decided."),
  component: Symptoms,
});

function Symptoms() {
  const { state, me, store } = useDemo();
  const pid = me.patientId!;
  const [shown, setShown] = useState<MessagePresentation | null>(null);
  const [correcting, setCorrecting] = useState<string | undefined>();
  const [formKey, setFormKey] = useState(0);
  const messageRef = useRef<HTMLDivElement>(null);
  const consented = hasActiveConsent(state, pid, "cp-symptoms");
  const entries = state.symptoms.filter(
    (s) =>
      s.patientId === pid || state.patients.find((p) => p.id === s.patientId)?.motherId === pid,
  );
  const records = state.patients.filter((p) => p.id === pid || p.motherId === pid);
  const acked = shown && state.messageAcks.some((a) => a.presentationId === shown.id);
  const original = entries.find((e) => e.id === correcting);

  // "Correct this entry" refills the form; move focus to it.
  useEffect(() => {
    if (correcting) document.getElementById("symptom")?.focus();
  }, [correcting]);

  // After saving, move focus to the safety message so it is read first.
  useEffect(() => {
    if (!shown) return;
    messageRef.current?.focus();
    messageRef.current?.scrollIntoView({ block: "center" });
  }, [shown]);

  return (
    <>
      <PageHeader
        title="Symptoms"
        intro="Entries are saved with the time you report them. A clinician reads each one and decides what happens next — the app never decides urgency."
      />
      {shown && (
        <div
          ref={messageRef}
          tabIndex={-1}
          role="alertdialog"
          aria-labelledby="sm-title"
          className="mb-6 rounded-xl border-2 border-destructive bg-card p-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <h2 id="sm-title" className="text-xl">
            Important safety message
          </h2>
          <p className="mt-2 text-lg">{shown.text}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            Shown {formatDateTime(shown.presentedAt)}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href="tel:112" className={btn}>
              Call 112
            </a>
            {acked ? (
              <Pill tone="ok">You confirmed you read this</Pill>
            ) : (
              <button
                className={btnGhost}
                onClick={() => run(() => store.acknowledgeMessage(me.id, shown.id))}
              >
                I have read this
              </button>
            )}
          </div>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={original ? "Correct an entry" : "Log a symptom"}>
          {!consented ? (
            <Empty>
              Symptom sharing is off.{" "}
              <Link to="/demo/patient/consent" className="font-semibold text-primary underline">
                Turn it on in Consent
              </Link>{" "}
              to log symptoms.
            </Empty>
          ) : (
            <form
              // Remounts with the chosen entry's values when correcting, and empty after a save.
              key={`${correcting ?? "new"}-${formKey}`}
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                try {
                  const res = store.submitSymptom(me.id, {
                    patientId: f.get("record") as string,
                    symptom: f.get("symptom") as string,
                    severity: f.get("severity") as SelfReportedSeverity,
                    onsetAt: istLocalToIso(f.get("onset") as string) ?? "",
                    notes: f.get("notes") as string,
                    correctionOf: correcting,
                  });
                  setShown(res.presentation);
                  setCorrecting(undefined);
                  setFormKey((k) => k + 1);
                } catch (err) {
                  run(() => {
                    throw err;
                  });
                }
              }}
            >
              <Field label="Who is this about?" htmlFor="record">
                <select
                  id="record"
                  name="record"
                  className={inputCls}
                  defaultValue={original?.patientId ?? pid}
                >
                  {(original ? records.filter((r) => r.id === original.patientId) : records).map(
                    (r) => (
                      <option key={r.id} value={r.id}>
                        {r.displayName}
                      </option>
                    ),
                  )}
                </select>
              </Field>
              <Field label="What are you noticing?" htmlFor="symptom">
                <input
                  id="symptom"
                  name="symptom"
                  required
                  className={inputCls}
                  defaultValue={original?.symptom}
                />
              </Field>
              <Field
                label="How bad does it feel to you?"
                htmlFor="severity"
                hint="Your own description — not a clinical assessment."
              >
                <select
                  id="severity"
                  name="severity"
                  className={inputCls}
                  defaultValue={original?.severity ?? "mild"}
                >
                  <option value="mild">Mild</option>
                  <option value="moderate">Moderate</option>
                  <option value="severe">Severe</option>
                </select>
              </Field>
              <Field label="When did it start? (India time)" htmlFor="onset">
                <input
                  id="onset"
                  name="onset"
                  type="datetime-local"
                  required
                  max={isoToIstLocal(new Date().toISOString())}
                  className={inputCls}
                  defaultValue={original ? isoToIstLocal(original.onsetAt) : undefined}
                />
              </Field>
              <Field label="Anything else (optional)" htmlFor="notes">
                <textarea
                  id="notes"
                  name="notes"
                  rows={3}
                  className={inputCls}
                  defaultValue={original?.notes}
                />
              </Field>
              <div className="flex flex-wrap gap-2">
                <button className={btn}>{original ? "Save correction" : "Save entry"}</button>
                {original && (
                  <button
                    type="button"
                    className={btnGhost}
                    onClick={() => setCorrecting(undefined)}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          )}
        </Panel>
        <Panel title="History">
          {entries.length === 0 ? (
            <Empty>No entries yet.</Empty>
          ) : (
            <ul className="space-y-2">
              {[...entries].reverse().map((s) => {
                const al = state.alerts.find((a) => a.symptomEntryId === s.id);
                const corrected = entries.some((x) => x.correctionOf === s.id);
                return (
                  <li key={s.id} className="rounded-lg border border-border p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong>{s.symptom}</strong>
                      <Pill>{s.severity} (self-reported)</Pill>
                      {s.correctionOf && <Pill tone="info">Correction</Pill>}
                      {corrected && <Pill>Replaced by a correction</Pill>}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {state.patients.find((p) => p.id === s.patientId)?.displayName} · started{" "}
                      {formatDateTime(s.onsetAt)} · reported {formatDateTime(s.recordedAt)}
                    </p>
                    {al && (
                      <div className="mt-2">
                        <TriageBadge value={al.triageClass} />
                      </div>
                    )}
                    {!corrected && consented && (
                      <button
                        className="mt-2 text-sm font-semibold text-primary underline"
                        onClick={() => setCorrecting(s.id)}
                      >
                        Correct this entry
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
