import { Empty, Panel, Pill } from "@/components/demo/kit";
import { btn, btnGhost } from "@/components/demo/btn";
import { formatDateTime } from "@/domain/labels";
import { useDemo, run } from "@/domain/useDemo";

export function IncidentList() {
  const { state, me, store } = useDemo();
  const name = (id: string) => state.personas.find((p) => p.id === id)?.name ?? id;
  if (state.incidents.length === 0) return <Empty>No incidents.</Empty>;
  return (
    <div className="space-y-3">
      {[...state.incidents].reverse().map((i) => (
        <Panel key={i.id}>
          <div className="flex flex-wrap items-center gap-2">
            <strong>{i.kind.replaceAll("_", " ")}</strong>
            <Pill tone={i.status === "open" ? "danger" : "ok"}>{i.status}</Pill>
            <span className="text-sm text-muted-foreground">
              {formatDateTime(i.at)} · reported by {name(i.reportedBy)}
            </span>
          </div>
          <p className="mt-1">{i.description}</p>
          <p className="text-sm text-muted-foreground">
            Records:{" "}
            {i.patientIds
              .map((p) => state.patients.find((x) => x.id === p)?.displayName)
              .join(", ")}
          </p>
          {i.status === "open" && (
            <div className="mt-2 flex flex-wrap gap-2">
              {!i.proposedAction ? (
                <button
                  className={btnGhost}
                  onClick={() =>
                    run(
                      () => store.proposeCaregiverRevocation(me.id, i.id),
                      "Proposed — needs a second approver",
                    )
                  }
                >
                  Propose revoking caregiver access
                </button>
              ) : (
                <button
                  className={btn}
                  onClick={() =>
                    run(
                      () => store.approveCaregiverRevocation(me.id, i.id),
                      "Caregiver access revoked",
                    )
                  }
                >
                  Approve revocation (proposed by {name(i.proposedAction.proposedBy)})
                </button>
              )}
              <button
                className={btnGhost}
                onClick={() =>
                  run(() => store.resolveIncident(me.id, i.id, "keep_hold"), "Resolved; hold kept")
                }
              >
                Resolve, keep hold
              </button>
              {!i.kind.startsWith("bereavement") && (
                <button
                  className={btnGhost}
                  onClick={() =>
                    run(
                      () => store.resolveIncident(me.id, i.id, "lift_hold"),
                      "Resolved; sharing restored",
                    )
                  }
                >
                  Resolve, lift hold
                </button>
              )}
            </div>
          )}
          {i.resolution && (
            <p className="mt-2 text-sm">
              Resolved by {name(i.resolution.by)}: {i.resolution.decision.replace("_", " ")}
            </p>
          )}
        </Panel>
      ))}
    </div>
  );
}
