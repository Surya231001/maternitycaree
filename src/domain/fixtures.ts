import { addDays, todayOf } from "./dates";
import type { AuditEvent, CarePlan, DemoState, MessagePresentation, SafetyMessage } from "./types";

// SYNTHETIC DEMO FIXTURES — fictional people, no real patient data.
// Every date is relative to `now`, so the demo always looks current.
// Seeded reviews, confirmed dating, published plans and confirmed appointments
// are synthetic samples, not real clinical or hospital decisions.
export function buildFixtures(now: Date = new Date()): DemoState {
  const today = todayOf(now);
  const day = (n: number) => addDays(today, n);
  const at = (days: number, hours = 0) =>
    new Date(now.getTime() + (days * 24 + hours) * 3_600_000).toISOString();
  const t0 = at(-140);
  const fallback: SafetyMessage = {
    id: "MSG-EMERGENCY-FALLBACK",
    version: 1,
    language: "en",
    text: "Your entry has been saved. This app does not watch your entries in real time and is not an emergency service. If you think you or your baby may be in danger, call 112 now or go to the nearest emergency department.",
  };
  const shown = (n: number, patientId: string, presentedAt: string): MessagePresentation =>
    Object.freeze({
      id: `mp-seed-${n}`,
      patientId,
      symptomEntryId: `sx-seed-${n}`,
      alertId: `al-seed-${n}`,
      messageId: fallback.id,
      version: fallback.version,
      language: fallback.language,
      text: fallback.text,
      channel: "in_app",
      presentedAt,
      outcome: "displayed",
    });
  const plan = (n: number, patientId: string, updatedAt: string, items: string[]): CarePlan => ({
    id: `plan-seed-${n}`,
    patientId,
    version: 1,
    status: "published",
    items,
    authorId: "p-meera",
    approverId: "p-kiran",
    updatedAt,
  });

  const state: DemoState = {
    personas: [
      {
        id: "p-asha",
        name: "Asha (synthetic patient)",
        role: "patient",
        sessionId: "s-asha",
        revoked: false,
        patientId: "m-1",
      },
      {
        id: "p-lakshmi",
        name: "Lakshmi (synthetic patient)",
        role: "patient",
        sessionId: "s-lak",
        revoked: false,
        patientId: "m-2",
      },
      {
        id: "p-ravi",
        name: "Ravi (synthetic caregiver)",
        role: "caregiver",
        sessionId: "s-ravi",
        revoked: false,
      },
      {
        id: "p-meera",
        name: "Dr. Meera (synthetic clinician)",
        role: "clinician",
        sessionId: "s-meera",
        revoked: false,
        assignedPatientIds: ["m-1", "m-2", "c-2"],
      },
      {
        id: "p-kiran",
        name: "Dr. Kiran (synthetic clinician)",
        role: "clinician",
        sessionId: "s-kiran",
        revoked: false,
        assignedPatientIds: ["m-1", "m-2", "c-2"],
      },
      {
        id: "p-neha",
        name: "Neha (synthetic operations)",
        role: "operations",
        sessionId: "s-neha",
        revoked: false,
      },
      {
        id: "p-sam",
        name: "Sam (synthetic security admin)",
        role: "security_admin",
        sessionId: "s-sam",
        revoked: false,
      },
      {
        id: "p-priya",
        name: "Priya (synthetic security admin)",
        role: "security_admin",
        sessionId: "s-priya",
        revoked: false,
      },
    ],
    patients: [
      {
        id: "m-1",
        kind: "mother",
        displayName: "Asha (synthetic)",
        careException: "none",
        bereavementReview: false,
        sharingHold: false,
        synthetic: true,
      },
      {
        id: "m-2",
        kind: "mother",
        displayName: "Lakshmi (synthetic)",
        careException: "none",
        bereavementReview: false,
        sharingHold: false,
        synthetic: true,
      },
      {
        id: "c-2",
        kind: "child",
        displayName: "Baby of Lakshmi (synthetic)",
        motherId: "m-2",
        birthDate: day(-42),
        careException: "none",
        bereavementReview: false,
        sharingHold: false,
        synthetic: true,
      },
    ],
    caregiverLinks: [{ id: "cl-1", caregiverId: "p-ravi", patientId: "m-1", active: true }],
    consentPolicies: [
      {
        id: "cp-terms",
        version: 1,
        title: "Terms of use",
        summary: "This demo uses synthetic data and is not a medical service.",
        required: true,
      },
      {
        id: "cp-symptoms",
        version: 2,
        title: "Symptom sharing with your care team",
        summary: "Lets your entries be shown to your assigned care team for human review.",
        required: false,
      },
      {
        id: "cp-caregiver",
        version: 1,
        title: "Caregiver access",
        summary: "Lets a linked caregiver view your plan and appointments.",
        required: false,
      },
    ],
    consents: [
      ["m-1", "cp-terms", 1, "p-asha", t0],
      ["m-1", "cp-symptoms", 2, "p-asha", t0],
      ["m-2", "cp-terms", 1, "p-lakshmi", t0],
      ["m-2", "cp-symptoms", 2, "p-lakshmi", t0],
      ["m-1", "cp-caregiver", 1, "p-asha", at(-130)],
    ].map(([patientId, policyId, version, actorId, when], i) => ({
      id: `con-${i + 1}`,
      patientId: patientId as string,
      policyId: policyId as string,
      version: version as number,
      decision: "granted" as const,
      at: when as string,
      actorId: actorId as string,
    })),
    // Asha: 28 weeks 0 days today, dating confirmed by a clinician.
    dating: [
      {
        id: "d-1",
        patientId: "m-1",
        source: "lmp",
        anchorDate: day(-196),
        recordedAt: t0,
        recordedBy: "p-asha",
        note: "Self-reported",
      },
      {
        id: "d-2",
        patientId: "m-1",
        source: "clinician_confirmed",
        anchorDate: day(84),
        recordedAt: at(-126),
        recordedBy: "p-meera",
        note: "Synthetic sample confirmation",
      },
    ],
    symptoms: [
      {
        id: "sx-seed-1",
        patientId: "m-1",
        symptom: "Backache (synthetic sample)",
        severity: "mild",
        onsetAt: at(-4),
        recordedAt: at(-3),
        recordedBy: "p-asha",
        notes: "",
      },
      {
        id: "sx-seed-2",
        patientId: "m-1",
        symptom: "Trouble sleeping (synthetic sample)",
        severity: "mild",
        onsetAt: at(-1, -6),
        recordedAt: at(-1),
        recordedBy: "p-asha",
        notes: "",
      },
      {
        id: "sx-seed-3",
        patientId: "m-2",
        symptom: "Feeling very tired (synthetic sample)",
        severity: "moderate",
        onsetAt: at(-3),
        recordedAt: at(-2),
        recordedBy: "p-lakshmi",
        notes: "",
      },
    ],
    alerts: [
      {
        id: "al-seed-1",
        patientId: "m-1",
        symptomEntryId: "sx-seed-1",
        triageClass: "routine",
        priority: "standard",
        status: "closed",
        createdAt: at(-3),
        queuePresentedAt: at(-3),
        events: [
          { at: at(-3), actorId: "system", type: "queued" },
          { at: at(-3, 2), actorId: "p-meera", type: "acknowledged" },
          { at: at(-3, 2), actorId: "p-meera", type: "triage_set", detail: "routine" },
          { at: at(-3, 3), actorId: "p-meera", type: "closed" },
        ],
      },
      {
        id: "al-seed-2",
        patientId: "m-1",
        symptomEntryId: "sx-seed-2",
        triageClass: null,
        priority: "standard",
        status: "open",
        createdAt: at(-1),
        queuePresentedAt: at(-1),
        events: [{ at: at(-1), actorId: "system", type: "queued" }],
      },
      {
        id: "al-seed-3",
        patientId: "m-2",
        symptomEntryId: "sx-seed-3",
        triageClass: "non_urgent_review",
        priority: "standard",
        status: "escalated",
        createdAt: at(-2),
        queuePresentedAt: at(-2),
        events: [
          { at: at(-2), actorId: "system", type: "queued" },
          { at: at(-2, 1), actorId: "p-meera", type: "acknowledged" },
          { at: at(-2, 1), actorId: "p-meera", type: "triage_set", detail: "non_urgent_review" },
          {
            at: at(-2, 2),
            actorId: "p-meera",
            type: "escalated",
            detail: "Synthetic sample — a follow-up call is needed",
          },
        ],
      },
    ],
    reviews: [
      {
        id: "rv-seed-1",
        alertId: "al-seed-1",
        reviewerId: "p-meera",
        decision: "no_further_action",
        rationale: "Synthetic sample review — not a real clinical assessment.",
        at: at(-3, 3),
      },
    ],
    messages: [fallback],
    presentations: [shown(1, "m-1", at(-3)), shown(2, "m-1", at(-1)), shown(3, "m-2", at(-2))],
    messageAcks: [],
    content: [
      {
        id: "ct-how",
        title: "How symptom logging works",
        version: 1,
        category: "using_the_app",
        requiresAck: true,
        body: "Each entry is saved with the time you report it and the time it started. A clinician reads each entry and decides what happens next. The app never decides how urgent something is.",
      },
      {
        id: "ct-limits",
        title: "What this app cannot do",
        version: 1,
        category: "using_the_app",
        requiresAck: true,
        body: "It cannot diagnose, cannot replace a visit, and is not monitored around the clock. For emergencies call 112. You can always phone or visit the hospital instead of using the app.",
      },
      {
        id: "ct-visit",
        title: "Getting ready for an antenatal visit",
        version: 1,
        category: "visits",
        requiresAck: false,
        body: "Check the date, time and place of your visit the day before. Keep your hospital card, ID and any earlier reports and scan papers together in one folder. Write down the questions you want to ask so you don't forget them. Plan how you will get there and leave a little extra time for registration. If you can, bring someone with you to help remember what was said.",
      },
      {
        id: "ct-bag",
        title: "What to bring to the hospital",
        version: 1,
        category: "visits",
        requiresAck: false,
        body: "Pack a small bag ahead of time. Useful things: your hospital card and ID, your reports folder, your phone and charger, comfortable clothes, toiletries, and clothes and a blanket for the baby. Keep the phone numbers of the people you want to call written on paper too. Ask the hospital front desk whether there is anything they would like you to bring or leave at home.",
      },
      {
        id: "ct-checkup",
        title: "Questions to ask at your baby's check-up",
        version: 1,
        category: "visits",
        requiresAck: false,
        body: "It helps to arrive with a short list. You could ask: When is the next visit? Which papers or cards should I bring next time? Who do I call if I need to change the appointment? What will happen at the next visit? Where do I collect reports? Write the answers down, or ask someone with you to note them.",
      },
    ],
    contentAcks: [],
    carePlans: [
      plan(1, "m-1", at(-14), [
        "Come to your next antenatal visit on the date the hospital confirms (synthetic sample)",
        "Bring your earlier reports and scans to each visit (synthetic sample)",
        "Log any symptoms here so your care team can read them (synthetic sample)",
      ]),
      plan(2, "c-2", at(-35), [
        "Bring your baby's health card to every visit (synthetic sample)",
        "Ask your clinic which vaccinations are due at the next visit (synthetic sample)",
        "Write down feeding or care questions for your next visit (synthetic sample)",
      ]),
      plan(3, "m-2", at(-34), [
        "Keep the date of your follow-up visit once the hospital confirms it (synthetic sample)",
        "Bring your discharge papers to the visit (synthetic sample)",
        "Write down any questions for your care team before the visit (synthetic sample)",
      ]),
    ],
    tasks: [
      {
        id: "t-5",
        patientId: "m-1",
        title: "Note questions for your next visit (synthetic)",
        due: day(6),
        owner: "patient",
        status: "open",
      },
      {
        id: "t-2",
        patientId: "m-1",
        title: "Call to arrange next visit (synthetic)",
        due: day(-1),
        owner: "operations",
        status: "open",
      },
      {
        id: "t-3",
        patientId: "m-2",
        title: "Postnatal follow-up call (synthetic)",
        due: day(2),
        owner: "clinician",
        status: "open",
      },
      {
        id: "t-6",
        patientId: "c-2",
        title: "Baby's vaccination visit is due — ask your clinic which vaccines (synthetic)",
        due: day(3),
        owner: "patient",
        status: "open",
      },
    ],
    appointments: [
      {
        id: "ap-seed-1",
        patientId: "m-1",
        kind: "booking",
        preferredDate: day(7),
        reason: "Antenatal visit (synthetic sample)",
        status: "confirmed_by_hospital",
        createdAt: at(-10),
        confirmationRef: "SAMPLE-0001",
      },
      {
        id: "ap-seed-2",
        patientId: "m-1",
        kind: "booking",
        preferredDate: day(21),
        reason: "Follow-up visit (synthetic sample)",
        status: "requested",
        createdAt: at(-1),
      },
      {
        id: "ap-seed-3",
        patientId: "c-2",
        kind: "booking",
        preferredDate: day(10),
        reason: "Baby's check-up (synthetic sample)",
        status: "forwarded_to_scheduling",
        createdAt: at(-2),
      },
    ],
    reminders: [
      {
        id: "r-1",
        patientId: "m-1",
        title: "Weekly check-in prompt",
        category: "pregnancy",
        suppressed: false,
      },
      {
        id: "r-2",
        patientId: "c-2",
        title: "Newborn check reminder",
        category: "newborn",
        suppressed: false,
      },
      {
        id: "r-3",
        patientId: "m-2",
        title: "Postpartum check-in prompt",
        category: "postpartum",
        suppressed: false,
      },
    ],
    incidents: [
      {
        id: "inc-seed-1",
        kind: "wrong_record",
        patientIds: ["m-2", "c-2"],
        reportedBy: "p-lakshmi",
        description: "A visit summary looked like someone else's (synthetic sample)",
        at: at(-20),
        status: "resolved",
        resolution: { by: "p-meera", decision: "lift_hold", at: at(-19) },
      },
    ],
    audit: [],
  };
  state.audit = seedAudit(state);
  return state;
}

/** One audit entry for every seeded event, newest first, so the trail matches the data. */
function seedAudit(s: DemoState): AuditEvent[] {
  const out: Omit<AuditEvent, "id">[] = [];
  const add = (
    when: string,
    actorId: string,
    action: string,
    entity: string,
    entityId: string,
    detail?: string,
  ) => out.push({ at: when, actorId, action, entity, entityId, detail });
  const hoursBefore = (iso: string, h: number) =>
    new Date(Date.parse(iso) - h * 3_600_000).toISOString();
  const personaOf = (patientId: string) => {
    const rec = s.patients.find((p) => p.id === patientId)!;
    return s.personas.find((p) => p.patientId === (rec.motherId ?? rec.id))!.id;
  };

  for (const c of s.consents) {
    const policy = s.consentPolicies.find((p) => p.id === c.policyId)!;
    add(c.at, c.actorId, `consent_${c.decision}`, "consent", c.id, consentDetail(policy));
  }
  for (const d of s.dating)
    add(d.recordedAt, d.recordedBy, "dating_recorded", "dating", d.id, d.source);
  for (const e of s.symptoms) add(e.recordedAt, e.recordedBy, "symptom_recorded", "symptom", e.id);
  for (const p of s.presentations)
    add(
      p.presentedAt,
      personaOf(p.patientId),
      "safety_message_presented",
      "message_presentation",
      p.id,
      `version ${p.version}, ${p.language}`,
    );
  const alertAction = {
    acknowledged: "alert_acknowledged",
    triage_set: "triage_set",
    priority_set: "priority_set",
    escalated: "alert_escalated",
    closed: "alert_closed",
  } as const;
  for (const al of s.alerts)
    for (const ev of al.events)
      if (ev.type !== "queued")
        add(ev.at, ev.actorId, alertAction[ev.type], "alert", al.id, ev.detail);
  for (const r of s.reviews)
    add(r.at, r.reviewerId, "safety_review_recorded", "safety_review", r.id, r.decision);
  for (const p of s.carePlans) {
    const v = `version ${p.version}`;
    add(hoursBefore(p.updatedAt, 2), p.authorId, "care_plan_drafted", "care_plan", p.id, v);
    add(hoursBefore(p.updatedAt, 1), p.authorId, "care_plan_submitted", "care_plan", p.id);
    add(p.updatedAt, p.approverId!, "care_plan_published", "care_plan", p.id, v);
  }
  for (const a of s.appointments) {
    add(a.createdAt, personaOf(a.patientId), "appointment_requested", "appointment", a.id, a.kind);
    const later = new Date(Date.parse(a.createdAt) + 3 * 3_600_000).toISOString();
    if (a.status === "forwarded_to_scheduling")
      add(later, "p-neha", "appointment_forwarded", "appointment", a.id);
    if (a.status === "confirmed_by_hospital")
      add(
        later,
        "p-neha",
        "appointment_confirmed",
        "appointment",
        a.id,
        `simulated, ${a.confirmationRef}`,
      );
  }
  for (const i of s.incidents) {
    add(i.at, i.reportedBy, "sensitive_sharing_hold_applied", "incident", i.id, i.kind);
    if (i.resolution)
      add(
        i.resolution.at,
        i.resolution.by,
        "incident_resolved",
        "incident",
        i.id,
        i.resolution.decision,
      );
  }
  return out
    .sort((a, b) => b.at.localeCompare(a.at))
    .map((e, n) => ({ id: `au-seed-${n + 1}`, ...e }));
}

export const consentDetail = (policy: { title: string; version: number }) =>
  `${policy.title}, version ${policy.version}`;
