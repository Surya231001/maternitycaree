import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { IncidentList } from "@/components/demo/IncidentList";
import {
  Empty,
  Gated,
  PageHeader,
  Panel,
  Pill,
  RequireRole,
  inputCls,
} from "@/components/demo/kit";
import { btn, btnGhost } from "@/components/demo/btn";
import { formatDateTime } from "@/domain/labels";
import {
  PRODUCTION_STEPUP_ENABLED,
  createGenesisProvisioning,
  createStepUpHarness,
} from "@/domain/security";
import { getDemoStore, useDemo, run } from "@/domain/useDemo";

export const Route = createFileRoute("/demo/admin")({
  component: () => (
    <RequireRole roles={["security_admin"]}>
      <Admin />
    </RequireRole>
  ),
});

const MOCK_CODE = "000000"; // deterministic mock TOTP for the harness only

function Admin() {
  const { state, me, store } = useDemo();
  const harness = useMemo(
    () =>
      createStepUpHarness({
        now: () => Date.now(),
        isSessionActive: (sid) =>
          !!getDemoStore()
            .getState()
            .personas.find((p) => p.sessionId === sid && !p.revoked),
        verifyCode: (_s, c) => c === MOCK_CODE,
      }),
    [],
  );
  const genesis = useMemo(() => createGenesisProvisioning(), []);
  const [, force] = useState(0);
  const [code, setCode] = useState("");
  const [target, setTarget] = useState("p-ravi");
  const [proofId, setProofId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const name = (id: string) => state.personas.find((p) => p.id === id)?.name ?? id;
  const audit = state.audit.filter(
    (a) =>
      !q || `${a.action} ${a.entity} ${name(a.actorId)}`.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <>
      <PageHeader
        title="Admin & security"
        intro="Visibility for roles, policies, content, rules, integrations and audit. Protected operations run only in a mock harness."
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Accounts & roles">
          <ul className="space-y-1 text-sm">
            {state.personas.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-2">
                {p.name} <Pill>{p.role.replace("_", " ")}</Pill>
                {p.revoked && <Pill tone="danger">revoked</Pill>}
                {p.revoked && (
                  <button
                    className="text-primary underline"
                    onClick={() => run(() => store.restorePersona(me.id, p.id), "Restored")}
                  >
                    restore
                  </button>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">
            No role-editing or admin signup exists. Real role changes await security governance
            (D-17).
          </p>
        </Panel>
        <Panel title="Revoke access (step-up required)">
          <Gated>
            Production step-up is{" "}
            {PRODUCTION_STEPUP_ENABLED ? "enabled" : "disabled pending Security approval (D-27)"}.
            This uses a mock verifier; code is {MOCK_CODE}.
          </Gated>
          <div className="mt-3 space-y-2">
            <select
              aria-label="Account to revoke"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className={inputCls}
            >
              {state.personas
                .filter((p) => p.id !== me.id)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
            <div className="flex gap-2">
              <input
                aria-label="Verification code"
                inputMode="numeric"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="6-digit code"
                className={inputCls}
              />
              <button
                className={btnGhost}
                onClick={() =>
                  run(() => {
                    setProofId(harness.verify(me.sessionId, `revoke:${target}`, code).id);
                    setCode("");
                  }, "Verified for 15 minutes, one use")
                }
              >
                Verify
              </button>
            </div>
            <button
              className={btn}
              disabled={!proofId}
              onClick={() =>
                run(
                  () =>
                    harness.consume(proofId!, me.sessionId, `revoke:${target}`, () =>
                      store.revokePersona(me.id, target),
                    ),
                  "Access revoked",
                ) && setProofId(null)
              }
            >
              Revoke access
            </button>
            {harness.log.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Security failures logged (no payloads): {harness.log.map((l) => l.event).join(", ")}
              </p>
            )}
          </div>
        </Panel>
        <Panel title="Security-admin genesis (two-person)">
          <Gated>
            Mock harness only. Approval of this process by Security is still open (D-17).
          </Gated>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              className={btnGhost}
              onClick={() =>
                run(() => {
                  genesis.request(me.id, "p-neha");
                  force((n) => n + 1);
                }, "Nomination recorded")
              }
            >
              Nominate Neha
            </button>
          </div>
          <ul className="mt-2 space-y-1 text-sm">
            {genesis.requests.map((r) => (
              <li key={r.id}>
                {name(r.candidateId)} nominated by {name(r.requestedBy)} — {r.status}
                {r.approvedBy && ` by ${name(r.approvedBy)}`}
                {r.status === "pending" && (
                  <button
                    className="ml-2 text-primary underline"
                    onClick={() =>
                      run(() => {
                        genesis.approve(r.id, me.id);
                        force((n) => n + 1);
                      }, "Approved")
                    }
                  >
                    approve as me
                  </button>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">
            Switch to the other security admin to give the independent approval.
          </p>
        </Panel>
        <Panel title="Consent policy versions">
          <ul className="text-sm">
            {state.consentPolicies.map((p) => (
              <li key={p.id}>
                {p.title} — v{p.version}
                {p.required && " (required)"}
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Content versions">
          <ul className="space-y-1 text-sm">
            {state.content.map((c) => (
              <li key={c.id}>
                {c.title} v{c.version}{" "}
                <Pill tone={c.status === "approved_non_clinical" ? "ok" : "warn"}>
                  {c.status.replaceAll("_", " ")}
                </Pill>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Safety rule registry">
          <ul className="space-y-1 text-sm">
            {state.rules.map((r) => (
              <li key={r.id}>
                {r.name} v{r.version} <Pill tone="warn">Inactive — awaiting clinical approval</Pill>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">
            Clinical automation on patient-generated data is blocked in this prototype.
          </p>
        </Panel>
        <Panel title="Environment & integrations" className="lg:col-span-2">
          <p className="mb-2">
            <Pill tone="warn">Environment: synthetic demo (in-browser only)</Pill>
          </p>
          <ul className="grid gap-2 text-sm sm:grid-cols-2">
            {state.integrations.map((i) => (
              <li key={i.id} className="rounded-lg border border-border p-3">
                <strong>{i.name}</strong> <Pill>Simulated · not connected</Pill>
                <p className="text-muted-foreground">{i.note}</p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <h2 className="mt-8 mb-3 text-2xl">Incidents</h2>
      <IncidentList />
      <Panel
        title="Audit trail"
        className="mt-6"
        actions={
          <input
            aria-label="Search audit"
            placeholder="Search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className={`${inputCls} max-w-56`}
          />
        }
      >
        {audit.length === 0 ? (
          <Empty>No events yet.</Empty>
        ) : (
          <ul className="max-h-96 space-y-1 overflow-auto text-sm">
            {audit.map((a) => (
              <li key={a.id}>
                {formatDateTime(a.at)} · <strong>{a.action.replaceAll("_", " ")}</strong> ·{" "}
                {a.entity} {a.entityId} · {name(a.actorId)}
                {a.detail && ` · ${a.detail}`}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
