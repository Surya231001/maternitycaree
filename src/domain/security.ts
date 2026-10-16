// D-27 Option 2 mock harness and D-17 two-person genesis provisioning.
// Mock only: production activation stays disabled pending Security approval.

export const PRODUCTION_STEPUP_ENABLED = false;
export const STEPUP_TTL_MS = 15 * 60 * 1000;
export const STEPUP_RATE_LIMIT = 5;
export const STEPUP_RATE_WINDOW_MS = 10 * 60 * 1000;

export interface StepUpProof {
  id: string;
  sessionId: string;
  action: string;
  issuedAt: number;
  consumedAt?: number;
}

export interface SecurityLogEntry {
  at: number;
  event: string; // never contains codes, tokens or payloads
}

export class StepUpError extends Error {}

export function createStepUpHarness(opts: {
  now: () => number;
  isSessionActive: (sessionId: string) => boolean;
  verifyCode: (sessionId: string, code: string) => boolean;
}) {
  const proofs = new Map<string, StepUpProof>();
  const attempts = new Map<string, number[]>();
  const log: SecurityLogEntry[] = [];
  let n = 0;
  const fail = (event: string): never => {
    log.push({ at: opts.now(), event });
    throw new StepUpError(event);
  };

  return {
    log,
    verify(sessionId: string, action: string, code: string): StepUpProof {
      const now = opts.now();
      const recent = (attempts.get(sessionId) ?? []).filter((t) => now - t < STEPUP_RATE_WINDOW_MS);
      if (recent.length >= STEPUP_RATE_LIMIT) fail("rate_limited");
      recent.push(now);
      attempts.set(sessionId, recent);
      let active = false;
      try {
        active = opts.isSessionActive(sessionId);
      } catch {
        fail("auth_unavailable");
      }
      if (!active) fail("session_inactive");
      let ok = false;
      try {
        ok = opts.verifyCode(sessionId, code);
      } catch {
        fail("auth_unavailable");
      }
      if (!ok) fail("verification_failed");
      const proof: StepUpProof = { id: `su-${++n}`, sessionId, action, issuedAt: now };
      proofs.set(proof.id, proof);
      return { ...proof };
    },
    /** Atomically validates and consumes the proof, then runs the action. */
    consume<T>(proofId: string, sessionId: string, action: string, run: () => T): T {
      const p = proofs.get(proofId);
      if (!p) return fail("unknown_proof");
      if (p.consumedAt !== undefined) fail("replay");
      if (p.sessionId !== sessionId) fail("wrong_session");
      if (p.action !== action) fail("wrong_action");
      if (opts.now() - p.issuedAt > STEPUP_TTL_MS) fail("expired");
      if (!opts.isSessionActive(sessionId)) fail("session_revoked");
      p.consumedAt = opts.now();
      return run();
    },
  };
}

export interface GenesisRequest {
  id: string;
  candidateId: string;
  requestedBy: string;
  approvedBy?: string;
  status: "pending" | "approved";
}

export class ProvisioningError extends Error {}

export function createGenesisProvisioning() {
  const requests: GenesisRequest[] = [];
  let n = 0;
  return {
    requests,
    request(requestedBy: string, candidateId: string) {
      if (requestedBy === candidateId) throw new ProvisioningError("Cannot nominate yourself.");
      const r: GenesisRequest = { id: `gen-${++n}`, candidateId, requestedBy, status: "pending" };
      requests.push(r);
      return r;
    },
    approve(requestId: string, approverId: string) {
      const r = requests.find((x) => x.id === requestId);
      if (!r) throw new ProvisioningError("Unknown request.");
      if (r.status !== "pending") throw new ProvisioningError("Already decided.");
      if (approverId === r.requestedBy || approverId === r.candidateId)
        throw new ProvisioningError("A second, independent person must approve.");
      r.approvedBy = approverId;
      r.status = "approved";
      return r;
    },
  };
}
