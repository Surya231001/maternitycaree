import { describe, expect, it } from "vitest";

import {
  createDemoStore,
  currentDating,
  canViewPatient,
  IntegrationUnavailableError,
} from "@/domain/store";
import { createGenesisProvisioning, createStepUpHarness, STEPUP_TTL_MS } from "@/domain/security";
import { buildFixtures } from "@/domain/fixtures";
import { addDays, todayOf } from "@/domain/dates";
import { isOverdue, patientTodos, pregnancyStatus } from "@/domain/pregnancy";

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
    s.recordDating("p-lakshmi", "m-2", "lmp", "2026-04-10");
    s.recordDating("p-meera", "m-2", "ultrasound", "2027-01-10");
    expect(currentDating(s.getState().dating, "m-2")!.record.source).toBe("ultrasound");
    s.recordDating("p-meera", "m-2", "clinician_confirmed", "2027-01-12");
    s.recordDating("p-lakshmi", "m-2", "lmp", "2026-04-20");
    const d = currentDating(s.getState().dating, "m-2")!;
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
    const mine = s.getState().symptoms.filter((e) => e.patientId === "m-2");
    expect(mine).toHaveLength(2);
    expect(mine[0]!.symptom).toBe("Headache");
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
    s.acknowledgeAlert("p-meera", alert.id);
    expect(s.getState().messageAcks).toHaveLength(0);
  });
  it.each(["routine", "non_urgent_review", "urgent_clinical_contact", "emergency_now"] as const)(
    "supports triage class %s",
    (tc) => {
      const s = mk();
      const { alert } = symptom(s);
      s.setTriage("p-meera", alert.id, tc);
      const al = s.getState().alerts.find((x) => x.id === alert.id)!;
      expect(al.triageClass).toBe(tc);
      expect(al.priority).toBe("standard");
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
    expect(s.getState().alerts.find((x) => x.id === alert.id)!.status).toBe("closed");
    expect(s.getState().reviews.filter((r) => r.alertId === alert.id)).toHaveLength(1);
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
    const seeded = s.getState().carePlans.find((p) => p.patientId === "m-1")!;
    const v1 = s.draftCarePlan("p-meera", "m-1", ["Item A"]);
    expect(v1.version).toBe(2);
    s.submitCarePlan("p-meera", v1.id);
    expect(() => s.approveCarePlan("p-meera", v1.id)).toThrow(/different clinician/);
    s.approveCarePlan("p-kiran", v1.id);
    const v2 = s.draftCarePlan("p-kiran", "m-1", ["Item B"]);
    expect(v2.version).toBe(3);
    s.submitCarePlan("p-kiran", v2.id);
    s.approveCarePlan("p-meera", v2.id);
    const plans = s.getState().carePlans;
    expect(plans.find((p) => p.id === seeded.id)!.status).toBe("superseded");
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
    expect(s.getState().appointments.find((a) => a.id === r.id)!.status).toBe(
      "forwarded_to_scheduling",
    );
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
    s.openBereavementReview("p-meera", "c-2", "child", "test");
    const st = s.getState();
    const linked = st.reminders.filter((r) => ["m-2", "c-2"].includes(r.patientId));
    expect(linked).toHaveLength(2);
    expect(linked.every((r) => r.suppressed)).toBe(true);
    expect(st.reminders.find((r) => r.patientId === "m-1")!.suppressed).toBe(false);
    expect(st.patients.find((p) => p.id === "m-2")!.sharingHold).toBe(true);
    expect(st.patients).toHaveLength(3);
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
    expect(canViewPatient(st, asha, "m-1")).toBe(true);
    const lakshmi = st.personas.find((p) => p.id === "p-lakshmi")!;
    expect(canViewPatient(st, lakshmi, "c-2")).toBe(true);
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

describe("seed data (relative to today)", () => {
  const today = todayOf(T);
  const st = buildFixtures(T);
  it("moves with the clock", () => {
    const later = new Date(T.getTime() + 30 * 86_400_000);
    const a = buildFixtures(T).tasks.find((t) => t.id === "t-6")!.due;
    const b = buildFixtures(later).tasks.find((t) => t.id === "t-6")!.due;
    expect(b).toBe(addDays(a, 30));
  });
  it("Asha is 28 weeks pregnant, confirmed, with no baby record", () => {
    const p = pregnancyStatus(st.dating, "m-1", today)!;
    expect(p.provisional).toBe(false);
    expect(p.gestationalAge).toMatchObject({ weeks: 28, days: 0, trimester: 3 });
    expect(p.dueDate).toBe(addDays(today, 84));
    expect(st.patients.some((x) => x.motherId === "m-1")).toBe(false);
  });
  it("Asha has consent, two symptoms (one reviewed), a plan and two appointments", () => {
    const sx = st.symptoms.filter((e) => e.patientId === "m-1");
    expect(sx).toHaveLength(2);
    const reviewed = st.alerts.filter((a) => st.reviews.some((r) => r.alertId === a.id));
    expect(reviewed.map((a) => a.symptomEntryId)).toEqual([sx[0]!.id]);
    expect(st.alerts.find((a) => a.symptomEntryId === sx[1]!.id)!.triageClass).toBeNull();
    expect(st.presentations.map((p) => p.symptomEntryId)).toEqual(sx.map((e) => e.id));
    expect(
      st.carePlans.filter((p) => p.patientId === "m-1" && p.status === "published"),
    ).toHaveLength(1);
    expect(
      st.appointments
        .filter((a) => a.patientId === "m-1")
        .map((a) => a.status)
        .sort(),
    ).toEqual(["confirmed_by_hospital", "requested"]);
    const s = mk();
    expect(() =>
      s.submitSymptom("p-asha", {
        patientId: "m-1",
        symptom: "x",
        severity: "mild",
        onsetAt: T.toISOString(),
      }),
    ).not.toThrow();
  });
  it("Lakshmi is 6 weeks postpartum with a baby, a newborn plan and a vaccination to-do", () => {
    const baby = st.patients.find((x) => x.motherId === "m-2")!;
    expect(baby.birthDate).toBe(addDays(today, -42));
    expect(st.carePlans.find((p) => p.patientId === baby.id)!.status).toBe("published");
    expect(
      patientTodos(st, "m-2", today)
        .map((t) => t.title)
        .join(),
    ).toMatch(/vaccination/i);
    expect(pregnancyStatus(st.dating, "m-2", today)).toBeNull();
  });
  it("plans were approved by a different clinician who can see the record", () => {
    for (const p of st.carePlans) {
      expect(p.approverId).not.toBe(p.authorId);
      const approver = st.personas.find((x) => x.id === p.approverId)!;
      expect(canViewPatient(st, approver, p.patientId)).toBe(true);
    }
  });
});

describe("gestational age", () => {
  const rec = (source: "lmp" | "ultrasound" | "clinician_confirmed", anchorDate: string) => [
    { id: "x", patientId: "m", source, anchorDate, recordedAt: "", recordedBy: "" },
  ];
  it("from last period: weeks + days, due date is 280 days later, provisional", () => {
    const p = pregnancyStatus(rec("lmp", "2026-01-01"), "m", "2026-04-11")!;
    expect(p.gestationalAge).toMatchObject({ weeks: 14, days: 2, trimester: 2 });
    expect(p.dueDate).toBe("2026-10-08");
    expect(p.provisional).toBe(true);
  });
  it("ultrasound stays provisional; clinician confirmation is not", () => {
    expect(pregnancyStatus(rec("ultrasound", "2026-10-08"), "m", "2026-04-11")!.provisional).toBe(
      true,
    );
    const p = pregnancyStatus(rec("clinician_confirmed", "2026-10-08"), "m", "2026-04-11")!;
    expect(p.provisional).toBe(false);
    expect(p.gestationalAge).toMatchObject({ weeks: 14, days: 2 });
  });
  it.each([
    ["2026-04-08", 13, 6, 1],
    ["2026-04-09", 14, 0, 2],
    ["2026-07-15", 27, 6, 2],
    ["2026-07-16", 28, 0, 3],
  ] as const)("on %s is %iw %id, trimester %i", (today, weeks, days, trimester) => {
    expect(pregnancyStatus(rec("lmp", "2026-01-01"), "m", today)!.gestationalAge).toMatchObject({
      weeks,
      days,
      trimester,
    });
  });
  it("gives no week for dates outside a pregnancy, and none without dating", () => {
    expect(pregnancyStatus(rec("lmp", "2026-06-01"), "m", "2026-04-11")!.gestationalAge).toBeNull();
    expect(pregnancyStatus(rec("lmp", "2025-01-01"), "m", "2026-04-11")!.gestationalAge).toBeNull();
    expect(pregnancyStatus([], "m", "2026-04-11")).toBeNull();
  });
});

describe("to-dos", () => {
  const today = todayOf(T);
  it("hides the terms to-do once that consent is granted", () => {
    const st = buildFixtures(T);
    expect(patientTodos(st, "m-1", today).some((t) => t.id === "t-1")).toBe(false);
    st.consents = st.consents.filter((c) => !(c.patientId === "m-1" && c.policyId === "cp-terms"));
    expect(patientTodos(st, "m-1", today).some((t) => t.id === "t-1")).toBe(true);
  });
  it("flags only open to-dos past their due date as overdue", () => {
    expect(isOverdue({ status: "open", due: addDays(today, -1) }, today)).toBe(true);
    expect(isOverdue({ status: "open", due: today }, today)).toBe(false);
    expect(isOverdue({ status: "done", due: addDays(today, -1) }, today)).toBe(false);
    const todos = patientTodos(buildFixtures(T), "m-1", today);
    expect(todos.filter((t) => t.overdue).map((t) => t.id)).toEqual(["t-4"]);
  });
});
