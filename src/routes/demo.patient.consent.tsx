import { createFileRoute } from "@tanstack/react-router";

import { Panel, PageHeader, Pill } from "@/components/demo/kit";
import { btn, btnGhost } from "@/components/demo/btn";
import { hasActiveConsent, latestConsent } from "@/domain/store";
import { formatDateTime } from "@/domain/labels";
import { demoHead } from "@/lib/demo-head";
import { useDemo, run } from "@/domain/useDemo";

export const Route = createFileRoute("/demo/patient/consent")({
  head: demoHead("Consent", "Turn sharing choices on or off and see their history."),
  component: Consent,
});

function Consent() {
  const { state, me, store } = useDemo();
  const pid = me.patientId!;
  return (
    <>
      <PageHeader
        title="Consent"
        intro="You can change optional choices at any time. Every change is recorded with its policy version."
      />
      <div className="space-y-4">
        {state.consentPolicies.map((p) => {
          const last = latestConsent(state, pid, p.id);
          const active = hasActiveConsent(state, pid, p.id);
          const outdated = last?.decision === "granted" && last.version !== p.version;
          const hist = state.consents.filter((c) => c.patientId === pid && c.policyId === p.id);
          return (
            <Panel
              key={p.id}
              title={p.title}
              actions={active ? <Pill tone="ok">On</Pill> : <Pill>Off</Pill>}
            >
              <p className="text-muted-foreground">{p.summary}</p>
              {outdated && (
                <p className="mt-2">
                  <Pill tone="warn">This policy changed — please turn it on again</Pill>
                </p>
              )}
              <div className="mt-3 flex gap-2">
                {!active && (
                  <button
                    className={btn}
                    onClick={() => run(() => store.setConsent(me.id, p.id, "granted"), "Turned on")}
                  >
                    Turn on
                  </button>
                )}
                {active && !p.required && (
                  <button
                    className={btnGhost}
                    onClick={() =>
                      run(() => store.setConsent(me.id, p.id, "withdrawn"), "Turned off")
                    }
                  >
                    Turn off
                  </button>
                )}
                {p.required && active && (
                  <span className="text-sm text-muted-foreground">
                    Required — can't be turned off.
                  </span>
                )}
              </div>
              {hist.length > 0 && (
                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer font-semibold">
                    History ({hist.length})
                  </summary>
                  <ul className="mt-2 space-y-1">
                    {hist.map((h) => (
                      <li key={h.id}>
                        {h.decision === "granted" ? "Turned on" : "Turned off"} · version{" "}
                        {h.version} · {formatDateTime(h.at)}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </Panel>
          );
        })}
      </div>
    </>
  );
}
