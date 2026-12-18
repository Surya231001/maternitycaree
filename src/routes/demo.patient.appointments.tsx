import { createFileRoute } from "@tanstack/react-router";

import { Empty, Field, Panel, PageHeader, Pill, inputCls } from "@/components/demo/kit";
import { btn } from "@/components/demo/btn";
import { APPT_LABEL, formatDate } from "@/domain/labels";
import { useDemo, run } from "@/domain/useDemo";

export const Route = createFileRoute("/demo/patient/appointments")({ component: Appts });

function Appts() {
  const { state, me, store } = useDemo();
  const mine = state.appointments.filter((a) => a.patientId === me.patientId);
  return (
    <>
      <PageHeader
        title="Appointments"
        intro="Send a request. It is only confirmed once the hospital's scheduling team confirms it — the scheduling system is not connected in this prototype."
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="New request">
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              if (
                run(
                  () =>
                    store.requestAppointment(me.id, {
                      patientId: me.patientId!,
                      kind: f.get("kind") as "booking",
                      preferredDate: f.get("date") as string,
                      reason: f.get("reason") as string,
                    }),
                  "Request sent — not yet confirmed",
                )
              )
                e.currentTarget.reset();
            }}
          >
            <Field label="Type" htmlFor="kind">
              <select id="kind" name="kind" className={inputCls}>
                <option value="booking">New appointment</option>
                <option value="reschedule">Reschedule</option>
              </select>
            </Field>
            <Field label="Preferred date" htmlFor="date">
              <input id="date" name="date" type="date" required className={inputCls} />
            </Field>
            <Field label="Reason" htmlFor="reason">
              <input id="reason" name="reason" className={inputCls} />
            </Field>
            <button className={btn}>Send request</button>
          </form>
        </Panel>
        <Panel title="Your requests">
          {mine.length === 0 ? (
            <Empty>No requests yet.</Empty>
          ) : (
            <ul className="space-y-2">
              {mine.map((a) => (
                <li key={a.id} className="rounded-lg border border-border p-3">
                  <strong>{a.kind === "booking" ? "New appointment" : "Reschedule"}</strong> ·
                  preferred {formatDate(a.preferredDate)}
                  <div className="mt-1">
                    <Pill
                      tone={
                        a.status === "declined"
                          ? "neutral"
                          : a.status === "confirmed_by_hospital"
                            ? "ok"
                            : "warn"
                      }
                    >
                      {APPT_LABEL[a.status]}
                    </Pill>
                    {a.confirmationRef && (
                      <span className="ml-2 text-xs text-muted-foreground">
                        Sample reference {a.confirmationRef} — the scheduling system is not
                        connected
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
