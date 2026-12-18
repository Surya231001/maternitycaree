import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { Empty, Field, Panel, PageHeader, Pill, inputCls } from "@/components/demo/kit";
import { btn, btnGhost } from "@/components/demo/btn";
import { todayOf } from "@/domain/dates";
import { APPT_KIND_LABEL, APPT_LABEL, APPT_TONE, formatDate } from "@/domain/labels";
import { useDemo, run } from "@/domain/useDemo";
import { demoHead } from "@/lib/demo-head";

export const Route = createFileRoute("/demo/patient/appointments")({
  head: demoHead("Appointments", "Request, reschedule and follow appointment requests."),
  component: Appts,
});

function Appts() {
  const { state, me, store } = useDemo();
  const pid = me.patientId!;
  const [rescheduling, setRescheduling] = useState<string | undefined>();
  const [formKey, setFormKey] = useState(0);
  const records = state.patients.filter((p) => p.id === pid || p.motherId === pid);
  const mine = state.appointments.filter((a) => records.some((r) => r.id === a.patientId));
  const original = mine.find((a) => a.id === rescheduling);
  const nameOf = (id: string) => records.find((r) => r.id === id)?.displayName;
  const today = todayOf();

  // "Reschedule" refills the form; move focus to it.
  useEffect(() => {
    if (rescheduling) document.getElementById("date")?.focus();
  }, [rescheduling]);
  return (
    <>
      <PageHeader
        title="Appointments"
        intro="Send a request. It becomes a booking only once the operations team confirms it."
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={original ? "Reschedule a request" : "New request"}>
          {original && (
            <p className="mb-3 text-sm text-muted-foreground">
              Moving the request for {formatDate(original.preferredDate)} (
              {nameOf(original.patientId)}).
            </p>
          )}
          <form
            // Remounts with the chosen request's values when rescheduling, and empty after sending.
            key={`${rescheduling ?? "new"}-${formKey}`}
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              if (
                run(
                  () =>
                    store.requestAppointment(me.id, {
                      patientId: f.get("record") as string,
                      preferredDate: f.get("date") as string,
                      reason: f.get("reason") as string,
                      rescheduleOf: rescheduling,
                    }),
                  "Request sent",
                )
              ) {
                setRescheduling(undefined);
                setFormKey((k) => k + 1);
              }
            }}
          >
            <Field label="Who is this for?" htmlFor="record">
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
            <Field label={original ? "New preferred date" : "Preferred date"} htmlFor="date">
              <input
                id="date"
                name="date"
                type="date"
                required
                min={today}
                className={inputCls}
                defaultValue={original?.preferredDate}
              />
            </Field>
            <Field label="Reason" htmlFor="reason">
              <input
                id="reason"
                name="reason"
                required
                className={inputCls}
                defaultValue={original?.reason}
              />
            </Field>
            <div className="flex flex-wrap gap-2">
              <button className={btn}>
                {original ? "Send reschedule request" : "Send request"}
              </button>
              {original && (
                <button
                  type="button"
                  className={btnGhost}
                  onClick={() => setRescheduling(undefined)}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </Panel>
        <Panel title="Your requests">
          {mine.length === 0 ? (
            <Empty>No requests yet.</Empty>
          ) : (
            <ul className="space-y-2">
              {mine.map((a) => {
                const moved = mine.find((x) => x.id === a.rescheduleOf);
                return (
                  <li key={a.id} className="rounded-lg border border-border p-3">
                    <p>
                      <strong>{APPT_KIND_LABEL[a.kind]}</strong> · {nameOf(a.patientId)} · preferred{" "}
                      {formatDate(a.preferredDate)}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {a.reason}
                      {moved && ` · moves the request for ${formatDate(moved.preferredDate)}`}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Pill tone={APPT_TONE[a.status]}>{APPT_LABEL[a.status]}</Pill>
                      {a.confirmationRef && (
                        <span className="text-xs text-muted-foreground">
                          Reference {a.confirmationRef}
                        </span>
                      )}
                      {a.status !== "declined" && (
                        <button
                          className="ml-auto text-sm font-semibold text-primary underline"
                          onClick={() => setRescheduling(a.id)}
                        >
                          Reschedule
                        </button>
                      )}
                    </div>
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
