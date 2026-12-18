import { createFileRoute } from "@tanstack/react-router";

import {
  Empty,
  Field,
  Panel,
  PageHeader,
  Pill,
  RequireRole,
  inputCls,
} from "@/components/demo/kit";
import { btnDanger } from "@/components/demo/btn";
import { APPT_KIND_LABEL, APPT_LABEL, APPT_TONE, formatDate } from "@/domain/labels";
import { demoHead } from "@/lib/demo-head";
import { visiblePatients } from "@/domain/store";
import { useDemo, run } from "@/domain/useDemo";

export const Route = createFileRoute("/demo/caregiver")({
  head: demoHead("Shared with you", "What a family member has agreed to share with a caregiver."),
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
          Nothing is shared with you right now. Sharing may be turned off or paused while a concern
          is reviewed.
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
                  <ul className="mt-1 space-y-2">
                    {appts.map((a) => (
                      <li key={a.id} className="flex flex-wrap items-center gap-2">
                        {APPT_KIND_LABEL[a.kind]} · {formatDate(a.preferredDate)} · {a.reason}
                        <Pill tone={APPT_TONE[a.status]}>{APPT_LABEL[a.status]}</Pill>
                      </li>
                    ))}
                  </ul>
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
              if (
                run(
                  () =>
                    store.reportConcern(
                      me.id,
                      linked[0]!.patientId,
                      "wrong_record",
                      f.get("d") as string,
                    ),
                  "Sharing paused for review",
                )
              )
                e.currentTarget.reset();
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
