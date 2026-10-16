import { describe, expect, it } from "vitest";

import {
  createDemoStore,
  currentDating,
  canViewPatient,
  IntegrationUnavailableError,
} from "@/domain/store";
import { createGenesisProvisioning, createStepUpHarness, STEPUP_TTL_MS } from "@/domain/security";
import { buildFixtures } from "@/domain/fixtures";

const T = new Date("2026-10-16T06:00:00.000Z");
const mk = () => createDemoStore({ now: () => T });
const me = (s: ReturnType<typeof mk>, id: string) =>
  s.getState().personas.find((p) => p.id === id)!;
const symptom = (s: ReturnType<typeof mk>) =>
  s.submitSymptom("p-lakshmi", {
    patientId: "m-2",
    symptom: "Headache",
    severity: "moderate",
    onsetAt: "2026-10-16T05:00:00.000Z",
  });

describe("consent", () => {
  it("withdrawal blocks symptom logging and records history", () => {
    const s = mk();
    s.setConsent("p-asha", "cp-symptoms", "granted");
    s.setConsent("p-asha", "cp-symptoms", "withdrawn");
    expect(() =>
      s.submitSymptom("p-asha", {
        patientId: "m-1",
        symptom: "x",
        severity: "mild",
        onsetAt: T.toISOString(),
      }),
    ).toThrow(/symptom sharing/);
    expect(
      s.getState().consents.filter((c) => c.policyId === "cp-symptoms" && c.patientId === "m-1"),
    ).toHaveLength(2);
  });
  it("required terms cannot be withdrawn", () => {
    expect(() => mk().setConsent("p-asha", "cp-terms", "withdrawn")).toThrow();
  });
});

describe("dating precedence", () => {
  it("clinician-confirmed beats ultrasound beats LMP", () => {
    const s = mk();
    s.recordDating("p-meera", "m-1", "ultrasound", "2027-01-10");
    expect(currentDating(s.getState().dating, "m-1")!.record.source).toBe("ultrasound");
    s.recordDating("p-meera", "m-1", "clinician_confirmed", "2027-01-12");
    s.recordDating("p-asha", "m-1", "lmp", "2026-04-20");
    const d = currentDating(s.getState().dating, "m-1")!;
    expect(d.record.source).toBe("clinician_confirmed");
    expect(d.confirmed).toBe(true);
  });
  it("patients cannot record ultrasound dates; invalid dates rejected", () => {
    const s = mk();
    expect(() => s.recordDating("p-asha", "m-1", "ultrasound", "2027-01-10")).toThrow(/clinician/);
    expect(() => s.recordDating("p-meera", "m-1", "ultrasound", "not-a-date")).toThrow(
      /valid date/,
    );
  });
});

describe("symptoms, triage and messages", () => {
  it("timestamps entries and queues them unassessed", () => {
    const s = mk();
    const r = symptom(s);
    expect(r.entry.recordedAt).toBe(T.toISOString());
    expect(r.entry.onsetAt).toBe("2026-10-16T05:00:00.000Z");
    expect(r.alert.triageClass).toBeNull();
  });
  it("rejects future onset", () => {
    expect(() =>
      mk().submitSymptom("p-lakshmi", {
        patientId: "m-2",
        symptom: "x",
        severity: "mild",
        onsetAt: "2027-01-01T00:00:00Z",
      }),
    ).toThrow(/future/);
  });
  it("corrections keep the original entry", () => {
    const s = mk();
    const a = symptom(s);
    s.submitSymptom("p-lakshmi", {
      patientId: "m-2",
      symptom: "Mild headache",
      severity: "mild",
      onsetAt: "2026-10-16T05:00:00Z",
      correctionOf: a.entry.id,
    });
    expect(s.getState().symptoms).toHaveLength(2);
    expect(s.getState().symptoms[0]!.symptom).toBe("Headache");
  });
  it("records the exact message text, version and language, frozen", () => {
    const s = mk();
    const { presentation } = symptom(s);
    const msg = s.getState().messages.find((m) => m.language === "en")!;
    expect(presentation.text).toBe(msg.text);
    expect(presentation.text).toContain("112");
    expect(presentation.version).toBe(1);
    expect(presentation.language).toBe("en");
    expect(Object.isFrozen(presentation)).toBe(true);
  });
  it("staff queue presentation is separate from patient message presentation", () => {
    const s = mk();
    const { alert, presentation } = symptom(s);
    expect(alert.queuePresentedAt).toBeDefined();
    expect(presentation.alertId).toBe(alert.id);
    expect(s.getState().messageAcks).toHaveLength(0);
  });
  it.each(["routine", "non_urgent_review", "urgent_clinical_contact", "emergency_now"] as const)(
    "supports triage class %s",
    (tc) => {
      const s = mk();
      const { alert } = symptom(s);
      s.setTriage("p-meera", alert.id, tc);
      expect(s.getState().alerts[0]!.triageClass).toBe(tc);
      expect(s.getState().alerts[0]!.priority).toBe("standard");
    },
  );
  it("lifecycle: closure requires acknowledgement and a separate safety review", () => {
    const s = mk();
    const { alert } = symptom(s);
    expect(() => s.closeAlert("p-meera", alert.id)).toThrow(/Acknowledge/);
    s.acknowledgeAlert("p-meera", alert.id);
    s.escalateAlert("p-meera", alert.id, "Needs call");
    expect(() => s.closeAlert("p-meera", alert.id)).toThrow(/safety review/);
    expect(() => s.recordSafetyReview("p-meera", alert.id, "follow_up_required", "x")).toThrow(
      /triage/,
    );
    s.setTriage("p-meera", alert.id, "non_urgent_review");
    s.recordSafetyReview("p-meera", alert.id, "follow_up_required", "Called patient");
    s.closeAlert("p-meera", alert.id);
    expect(s.getState().alerts[0]!.status).toBe("closed");
    expect(s.getState().reviews).toHaveLength(1);
  });
  it("unassigned clinician cannot triage", () => {
    const s = mk();
    const { alert } = symptom(s);
    expect(() => s.setTriage("p-kiran", alert.id, "routine")).toThrow(/access/);
  });
});

describe("care plans", () => {
  it("needs a second clinician; publishing supersedes", () => {
    const s = mk();
    const v1 = s.draftCarePlan("p-meera", "m-1", ["Item A"]);
    s.submitCarePlan("p-meera", v1.id);
    expect(() => s.approveCarePlan("p-meera", v1.id)).toThrow(/different clinician/);
    s.approveCarePlan("p-kiran", v1.id);
    const v2 = s.draftCarePlan("p-kiran", "m-1", ["Item B"]);
    expect(v2.version).toBe(2);
    s.submitCarePlan("p-kiran", v2.id);
    s.approveCarePlan("p-meera", v2.id);
    const plans = s.getState().carePlans;
    expect(plans.find((p) => p.id === v1.id)!.status).toBe("superseded");
    expect(plans.find((p) => p.id === v2.id)!.status).toBe("published");
  });
});

describe("appointments", () => {
  it("never become confirmed without the scheduling integration", () => {
    const s = mk();
    const r = s.requestAppointment("p-asha", {
      patientId: "m-1",
      kind: "booking",
      preferredDate: "2026-11-01",
      reason: "",
    });
    s.forwardAppointment("p-neha", r.id);
    expect(() => s.confirmAppointment("p-neha", r.id)).toThrow(IntegrationUnavailableError);
    expect(s.getState().appointments[0]!.status).toBe("forwarded_to_scheduling");
  });
});

describe("UIP / IAP", () => {
  it("are kept as separate schedules", () => {
    const sched = buildFixtures().immunizations.map((i) => i.schedule);
    expect(sched).toContain("UIP");
    expect(sched).toContain("IAP");
    expect(
      buildFixtures().immunizations.every((i) => i.status === "awaiting_clinical_approval"),
    ).toBe(true);
  });
});

describe("bereavement and sensitive sharing", () => {
  it("bereavement review suppresses linked reminders and holds sharing, sends nothing", () => {
    const s = mk();
    s.openBereavementReview("p-meera", "c-1", "child", "test");
    const st = s.getState();
    expect(
      st.reminders.filter((r) => ["m-1", "c-1"].includes(r.patientId)).every((r) => r.suppressed),
    ).toBe(true);
    expect(st.reminders.find((r) => r.patientId === "m-2")!.suppressed).toBe(false);
    expect(st.patients.find((p) => p.id === "m-1")!.sharingHold).toBe(true);
    expect(st.patients).toHaveLength(4);
  });
  it("caregiver revocation requires a second authorized person", () => {
    const s = mk();
    const inc = s.openBereavementReview("p-meera", "m-1", "mother", "test");
    s.proposeCaregiverRevocation("p-meera", inc.id);
    expect(() => s.approveCaregiverRevocation("p-meera", inc.id)).toThrow(/second/);
    s.approveCaregiverRevocation("p-sam", inc.id);
    expect(s.getState().caregiverLinks[0]!.active).toBe(false);
  });
  it("wrong-record concern freezes caregiver sharing immediately", () => {
    const s = mk();
    s.setConsent("p-asha", "cp-caregiver", "granted");
    expect(canViewPatient(s.getState(), me(s, "p-ravi"), "m-1")).toBe(true);
    const inc = s.reportConcern("p-asha", "m-1", "wrong_record", "Not my scan");
    expect(canViewPatient(s.getState(), me(s, "p-ravi"), "m-1")).toBe(false);
    expect(() => s.resolveIncident("p-asha", inc.id, "lift_hold")).toThrow();
    s.resolveIncident("p-meera", inc.id, "lift_hold");
    expect(canViewPatient(s.getState(), me(s, "p-ravi"), "m-1")).toBe(true);
  });
});

describe("access", () => {
  it("revoked accounts can do nothing", () => {
    const s = mk();
    s.revokePersona("p-sam", "p-meera");
    expect(canViewPatient(s.getState(), me(s, "p-meera"), "m-1")).toBe(false);
    expect(() => s.draftCarePlan("p-meera", "m-1", ["x"])).toThrow(/revoked/);
  });
  it("patients cannot see other patients; admins see no clinical records", () => {
    const st = buildFixtures();
    const asha = st.personas.find((p) => p.id === "p-asha")!;
    expect(canViewPatient(st, asha, "m-2")).toBe(false);
    expect(canViewPatient(st, asha, "c-1")).toBe(true);
    expect(
      canViewPatient(
        st,
        st.personas.find((p) => p.id === "p-sam")!,
        "m-1",
      ),
    ).toBe(false);
  });
});

describe("audit", () => {
  it("logs sensitive changes", () => {
    const s = mk();
    s.setConsent("p-asha", "cp-symptoms", "granted");
    s.reportConcern("p-asha", "m-1", "caregiver_identity", "unknown person");
    const actions = s.getState().audit.map((a) => a.action);
    expect(actions).toContain("consent_granted");
    expect(actions).toContain("sensitive_sharing_hold_applied");
  });
});

describe("synthetic isolation", () => {
  it("every patient fixture is flagged synthetic", () => {
    expect(buildFixtures().patients.every((p) => p.synthetic === true)).toBe(true);
    expect(buildFixtures().integrations.every((i) => i.state === "simulated_not_connected")).toBe(
      true,
    );
  });
});

describe("step-up harness (D-27 mock)", () => {
  const setup = () => {
    let now = 0;
    const active = new Set(["s1", "s2"]);
    const h = createStepUpHarness({
      now: () => now,
      isSessionActive: (s) => active.has(s),
      verifyCode: (_s, c) => c === "123456",
    });
    return { h, active, tick: (ms: number) => (now += ms) };
  };
  it("is single use", () => {
    const { h } = setup();
    const p = h.verify("s1", "revoke:x", "123456");
    expect(h.consume(p.id, "s1", "revoke:x", () => 1)).toBe(1);
    expect(() => h.consume(p.id, "s1", "revoke:x", () => 1)).toThrow("replay");
  });
  it("expires after 15 minutes", () => {
    const { h, tick } = setup();
    const p = h.verify("s1", "a", "123456");
    tick(STEPUP_TTL_MS + 1);
    expect(() => h.consume(p.id, "s1", "a", () => 1)).toThrow("expired");
  });
  it("rejects wrong session, wrong action, revoked session", () => {
    const { h, active } = setup();
    const p = h.verify("s1", "a", "123456");
    expect(() => h.consume(p.id, "s2", "a", () => 1)).toThrow("wrong_session");
    expect(() => h.consume(p.id, "s1", "b", () => 1)).toThrow("wrong_action");
    active.delete("s1");
    expect(() => h.consume(p.id, "s1", "a", () => 1)).toThrow("session_revoked");
  });
  it("rate limits to 5 attempts per 10 minutes and logs without payloads", () => {
    const { h } = setup();
    for (let i = 0; i < 5; i++) expect(() => h.verify("s1", "a", "bad")).toThrow();
    expect(() => h.verify("s1", "a", "123456")).toThrow("rate_limited");
    expect(JSON.stringify(h.log)).not.toContain("bad");
  });
  it("fails closed when auth is unavailable", () => {
    const h = createStepUpHarness({
      now: () => 0,
      isSessionActive: () => {
        throw new Error("down");
      },
      verifyCode: () => true,
    });
    expect(() => h.verify("s1", "a", "1")).toThrow("auth_unavailable");
  });
});

describe("genesis provisioning (D-17 mock)", () => {
  it("needs an independent second approver", () => {
    const g = createGenesisProvisioning();
    expect(() => g.request("a", "a")).toThrow();
    const r = g.request("a", "c");
    expect(() => g.approve(r.id, "a")).toThrow();
    expect(() => g.approve(r.id, "c")).toThrow();
    expect(g.approve(r.id, "b").status).toBe("approved");
  });
});
