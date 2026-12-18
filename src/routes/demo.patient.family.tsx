import { createFileRoute } from "@tanstack/react-router";

import { Empty, Field, Panel, PageHeader, Pill, inputCls } from "@/components/demo/kit";
import { btnDanger } from "@/components/demo/btn";
import { hasActiveConsent } from "@/domain/store";
import { demoHead } from "@/lib/demo-head";
import { useDemo, run } from "@/domain/useDemo";

export const Route = createFileRoute("/demo/patient/family")({
  head: demoHead("Family and sharing", "Linked records, caregivers and reporting a concern."),
  component: Family,
});

function Family() {
  const { state, me, store } = useDemo();
  const pid = me.patientId!;
  const records = state.patients.filter((p) => p.id === pid || p.motherId === pid);
  const links = state.caregiverLinks.filter((l) => l.patientId === pid);
  const caregiverConsent = hasActiveConsent(state, pid, "cp-caregiver");
  const hold = records.some((r) => r.sharingHold);
  return (
    <>
      <PageHeader
        title="Family & sharing"
        intro="Your record and your baby's record are linked. Caregivers only see what you consent to share."
      />
      {hold && (
        <p
          role="status"
          className="mb-4 rounded-lg border-2 border-destructive bg-card p-3 font-semibold"
        >
          Sharing is on hold while a concern is reviewed. Caregivers can't see your records right
          now.
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Linked records">
          <ul className="space-y-2">
            {records.map((r) => (
              <li key={r.id} className="flex flex-wrap gap-2">
                {r.displayName} <Pill>{r.kind}</Pill>
                {r.careException !== "none" && (
                  <Pill tone="info">{r.careException.replace("_", " ")}</Pill>
                )}
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Caregivers">
          <p className="mb-2 text-sm">
            Caregiver sharing consent:{" "}
            {caregiverConsent ? <Pill tone="ok">On</Pill> : <Pill>Off</Pill>}
          </p>
          {links.length === 0 ? (
            <Empty>No caregivers linked.</Empty>
          ) : (
            <ul className="space-y-1">
              {links.map((l) => (
                <li key={l.id}>
                  {state.personas.find((p) => p.id === l.caregiverId)?.name} —{" "}
                  {l.active ? "linked" : "access revoked"}
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Report a concern" className="lg:col-span-2">
          <p className="mb-3 text-sm text-muted-foreground">
            If something looks like someone else's record, or you're unsure who a caregiver is,
            report it. Sharing pauses immediately and a person reviews it.
          </p>
          <form
            className="grid gap-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              if (
                run(
                  () =>
                    store.reportConcern(
                      me.id,
                      pid,
                      f.get("kind") as "wrong_record",
                      f.get("desc") as string,
                    ),
                  "Sharing paused and the concern was reported",
                )
              )
                e.currentTarget.reset();
            }}
          >
            <Field label="Concern" htmlFor="kind">
              <select id="kind" name="kind" className={inputCls}>
                <option value="wrong_record">Wrong record</option>
                <option value="caregiver_identity">Caregiver identity</option>
              </select>
            </Field>
            <Field label="Details" htmlFor="desc">
              <input id="desc" name="desc" required className={inputCls} />
            </Field>
            <button className={btnDanger}>Pause sharing & report</button>
          </form>
        </Panel>
      </div>
    </>
  );
}
