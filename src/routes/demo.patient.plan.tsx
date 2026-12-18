import { createFileRoute } from "@tanstack/react-router";

import { Empty, Panel, PageHeader, Pill } from "@/components/demo/kit";
import { formatDateTime } from "@/domain/labels";
import { demoHead } from "@/lib/demo-head";
import { useDemo } from "@/domain/useDemo";

export const Route = createFileRoute("/demo/patient/plan")({
  head: demoHead("Care plan", "Published care plans for the patient and her baby."),
  component: Plan,
});

function Plan() {
  const { state, me } = useDemo();
  const ids = state.patients.filter((p) => p.id === me.patientId || p.motherId === me.patientId);
  return (
    <>
      <PageHeader
        title="Care plan"
        intro="Only plans approved by a second clinician appear here."
      />
      <div className="space-y-4">
        {ids.map((rec) => {
          const plan = state.carePlans.find(
            (p) => p.patientId === rec.id && p.status === "published",
          );
          return (
            <Panel
              key={rec.id}
              title={rec.displayName}
              actions={
                rec.careException !== "none" ? (
                  <Pill tone="info">{rec.careException.replace("_", " ")}</Pill>
                ) : undefined
              }
            >
              {!plan ? (
                <Empty>No published plan yet.</Empty>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground">
                    Version {plan.version} · published {formatDateTime(plan.updatedAt)}
                  </p>
                  <ul className="mt-2 list-disc pl-5">
                    {plan.items.map((i) => (
                      <li key={i}>{i}</li>
                    ))}
                  </ul>
                </>
              )}
            </Panel>
          );
        })}
      </div>
    </>
  );
}
