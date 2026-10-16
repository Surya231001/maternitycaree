import { createFileRoute } from "@tanstack/react-router";

import { Empty, Field, Panel, PageHeader, RequireRole, inputCls } from "@/components/demo/kit";
import { btnDanger } from "@/components/demo/btn";
import { APPT_LABEL } from "@/domain/labels";
import { visiblePatients } from "@/domain/store";
import { useDemo, run } from "@/domain/useDemo";

export const Route = createFileRoute("/demo/caregiver")({
  component: () => (
    <RequireRole roles={["caregiver"]}>
      <Caregiver />
    </RequireRole>
  ),
});

function Caregiver() {
  const { state, me, store } = useDemo();
  const visible = visiblePatients(state, me);
  const linked = state.caregiverLinks.filter((l) => l.caregiverId === me.id);
  return (
    <>
      <PageHeader
        title="Shared with you"
        intro="You only see what the family member has consented to share. Symptom details are never shared with caregivers."
      />
      {visible.length === 0 ? (
        <Empty>
          Nothing is shared with you right now. Sharing may be off, on hold for review, or not yet
          consented.
        </Empty>
      ) : (
        <div className="space-y-4">
          {visible.map((p) => {
            const plan = state.carePlans.find(
              (c) => c.patientId === p.id && c.status === "published",
            );
            const appts = state.appointments.filter((a) => a.patientId === p.id);
            return (
              <Panel key={p.id} title={p.displayName}>
                <p className="font-semibold">Care plan</p>
                {plan ? (
                  <ul className="list-disc pl-5">
                    {plan.items.map((i) => (
                      <li key={i}>{i}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground">None published.</p>
                )}
                <p className="mt-3 font-semibold">Appointment requests</p>
                {appts.length ? (
                  appts.map((a) => (
                    <p key={a.id}>
                      {a.preferredDate} — {APPT_LABEL[a.status]}
                    </p>
                  ))
                ) : (
                  <p className="text-muted-foreground">None.</p>
                )}
              </Panel>
            );
          })}
        </div>
      )}
      {linked.length > 0 && (
        <Panel title="Something wrong?" className="mt-4">
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              run(
                () =>
                  store.reportConcern(
                    me.id,
                    linked[0]!.patientId,
                    "wrong_record",
                    f.get("d") as string,
                  ),
                "Sharing paused for review",
              );
            }}
          >
            <Field label="Report a wrong or mixed-up record" htmlFor="d">
              <input id="d" name="d" required className={inputCls} />
            </Field>
            <button className={btnDanger}>Report</button>
          </form>
        </Panel>
      )}
    </>
  );
}
