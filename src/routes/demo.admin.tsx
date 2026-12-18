import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { IncidentList } from "@/components/demo/IncidentList";
import { Empty, PageHeader, Panel, Pill, RequireRole, inputCls } from "@/components/demo/kit";
import { btn, btnGhost } from "@/components/demo/btn";
import { formatDateTime } from "@/domain/labels";
import { createStepUpHarness } from "@/domain/security";
import { demoHead } from "@/lib/demo-head";
import { getDemoStore, useDemo, run } from "@/domain/useDemo";

export const Route = createFileRoute("/demo/admin")({
  head: demoHead("Admin and security", "Accounts, access, policy versions, incidents and audit."),
  component: () => (
    <RequireRole roles={["security_admin"]}>
      <Admin />
    </RequireRole>
  ),
});

const DEMO_CODE = "000000"; // fixed demo verification code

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
        verifyCode: (_s, c) => c === DEMO_CODE,
      }),
    [],
  );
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
        intro="Accounts, access, policy and content versions, incidents and the audit trail. Revoking access needs a second verification step."
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Accounts & roles">
          <ul className="space-y-1 text-sm">
            {state.personas.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-2">
                {p.name} <Pill>{p.role.replace("_", " ")}</Pill>
                {p.revoked && <Pill tone="danger">access revoked</Pill>}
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
          <p className="mt-2 text-xs text-muted-foreground">Roles are fixed in this demo.</p>
        </Panel>
        <Panel title="Revoke access (step-up required)">
          <p className="text-sm text-muted-foreground">
            Verify with the demo code {DEMO_CODE}. Each verification works once, for one account,
            for 15 minutes.
          </p>
          <div className="mt-3 space-y-2">
            <select
              aria-label="Account to revoke"
              value={target}
              onChange={(e) => {
                setTarget(e.target.value);
                setProofId(null);
              }}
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
                Failed attempts logged:{" "}
                {harness.log.map((l) => l.event.replaceAll("_", " ")).join(", ")}
              </p>
            )}
          </div>
        </Panel>
        <Panel title="Consent policy versions">
          <ul className="text-sm">
            {state.consentPolicies.map((p) => (
              <li key={p.id}>
                {p.title} — version {p.version}
                {p.required && " (required)"}
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Content versions">
          <ul className="space-y-1 text-sm">
            {state.content.map((c) => (
              <li key={c.id}>
                {c.title} — version {c.version}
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
                {a.entity.replaceAll("_", " ")} {a.entityId} · {name(a.actorId)}
                {a.detail && ` · ${a.detail.replaceAll("_", " ")}`}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
