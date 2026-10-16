import type { DemoState } from "./types";

// SYNTHETIC DEMO FIXTURES — fictional people, no real patient data.
// No completed clinical reviews, diagnoses or clinician approvals are seeded.
export function buildFixtures(): DemoState {
  const t0 = "2026-10-01T04:30:00.000Z";
  return {
    currentPersonaId: "p-asha",
    personas: [
      { id: "p-asha", name: "Asha (synthetic patient)", role: "patient", sessionId: "s-asha", revoked: false, patientId: "m-1" },
      { id: "p-lakshmi", name: "Lakshmi (synthetic patient)", role: "patient", sessionId: "s-lak", revoked: false, patientId: "m-2" },
      { id: "p-ravi", name: "Ravi (synthetic caregiver)", role: "caregiver", sessionId: "s-ravi", revoked: false },
      { id: "p-meera", name: "Dr. Meera (synthetic clinician)", role: "clinician", sessionId: "s-meera", revoked: false, assignedPatientIds: ["m-1", "c-1", "m-2", "c-2"] },
      { id: "p-kiran", name: "Dr. Kiran (synthetic clinician)", role: "clinician", sessionId: "s-kiran", revoked: false, assignedPatientIds: ["m-1", "c-1"] },
      { id: "p-neha", name: "Neha (synthetic operations)", role: "operations", sessionId: "s-neha", revoked: false },
      { id: "p-sam", name: "Sam (synthetic security admin)", role: "security_admin", sessionId: "s-sam", revoked: false },
      { id: "p-priya", name: "Priya (synthetic security admin)", role: "security_admin", sessionId: "s-priya", revoked: false },
    ],
    patients: [
      { id: "m-1", kind: "mother", displayName: "Asha (synthetic)", careException: "none", bereavementReview: false, sharingHold: false, synthetic: true },
      { id: "c-1", kind: "child", displayName: "Baby of Asha (synthetic)", motherId: "m-1", careException: "none", bereavementReview: false, sharingHold: false, synthetic: true },
      { id: "m-2", kind: "mother", displayName: "Lakshmi (synthetic)", careException: "none", bereavementReview: false, sharingHold: false, synthetic: true },
      { id: "c-2", kind: "child", displayName: "Baby of Lakshmi (synthetic)", motherId: "m-2", careException: "nicu", bereavementReview: false, sharingHold: false, synthetic: true },
    ],
    caregiverLinks: [{ id: "cl-1", caregiverId: "p-ravi", patientId: "m-1", active: true }],
    consentPolicies: [
      { id: "cp-terms", version: 1, title: "Prototype terms of use", summary: "This is a synthetic-data prototype, not a medical service.", required: true },
      { id: "cp-symptoms", version: 2, title: "Symptom sharing with your care team", summary: "Lets your entries be shown to your assigned care team for human review.", required: false },
      { id: "cp-caregiver", version: 1, title: "Caregiver access", summary: "Lets a linked caregiver view your plan and appointments.", required: false },
    ],
    consents: [
      { id: "con-1", patientId: "m-1", policyId: "cp-terms", version: 1, decision: "granted", at: t0, actorId: "p-asha" },
      { id: "con-2", patientId: "m-2", policyId: "cp-terms", version: 1, decision: "granted", at: t0, actorId: "p-lakshmi" },
      { id: "con-3", patientId: "m-2", policyId: "cp-symptoms", version: 2, decision: "granted", at: t0, actorId: "p-lakshmi" },
    ],
    dating: [
      { id: "d-1", patientId: "m-1", source: "lmp", anchorDate: "2026-04-10", recordedAt: t0, recordedBy: "p-asha", note: "Self-reported" },
    ],
    symptoms: [],
    alerts: [],
    reviews: [],
    messages: [
      { id: "MSG-EMERGENCY-FALLBACK", version: 1, language: "en", status: "approved_by_workflow", text: "Your entry has been saved. This app does not watch your entries in real time and is not an emergency service. If you think you or your baby may be in danger, call 112 now or go to the nearest emergency department." },
      { id: "MSG-EMERGENCY-FALLBACK", version: 1, language: "hi", status: "awaiting_translation_approval", text: "" },
    ],
    presentations: [],
    messageAcks: [],
    content: [
      { id: "ct-how", title: "How symptom logging works", version: 1, category: "using_the_app", status: "approved_non_clinical", requiresAck: true, body: "Each entry is saved with the time you report it and the time it started. A person from your care team reviews entries during staffed hours only. The app never decides how urgent something is." },
      { id: "ct-limits", title: "What this app cannot do", version: 1, category: "using_the_app", status: "approved_non_clinical", requiresAck: true, body: "It cannot diagnose, cannot replace a visit, and is not monitored around the clock. For emergencies call 112. You can always phone or visit the hospital instead of using the app." },
      { id: "ct-preg", title: "Pregnancy week-by-week", version: 1, category: "pregnancy", status: "awaiting_clinical_approval", requiresAck: false, body: "" },
      { id: "ct-post", title: "Recovering after birth", version: 1, category: "postpartum", status: "awaiting_clinical_approval", requiresAck: false, body: "" },
      { id: "ct-newborn", title: "Caring for your newborn", version: 1, category: "newborn", status: "awaiting_clinical_approval", requiresAck: false, body: "" },
    ],
    contentAcks: [],
    carePlans: [],
    tasks: [
      { id: "t-1", patientId: "m-1", title: "Review prototype terms", due: "2026-10-20", owner: "patient", status: "open" },
      { id: "t-2", patientId: "m-1", title: "Call to arrange first visit (synthetic)", due: "2026-10-10", owner: "operations", status: "open" },
      { id: "t-3", patientId: "m-2", title: "NICU family update call (synthetic)", due: "2026-10-18", owner: "clinician", status: "open" },
    ],
    appointments: [],
    reminders: [
      { id: "r-1", patientId: "m-1", title: "Weekly check-in prompt", category: "pregnancy", suppressed: false },
      { id: "r-2", patientId: "c-1", title: "Newborn check reminder", category: "newborn", suppressed: false },
      { id: "r-3", patientId: "m-2", title: "Postpartum check-in prompt", category: "postpartum", suppressed: false },
    ],
    incidents: [],
    immunizations: [
      { id: "uip-1", schedule: "UIP", label: "UIP schedule entries — awaiting clinical approval", status: "awaiting_clinical_approval" },
      { id: "iap-1", schedule: "IAP", label: "IAP schedule entries — awaiting clinical approval", status: "awaiting_clinical_approval" },
    ],
    rules: [
      { id: "rule-symptom-escalation", name: "Symptom escalation rule set", version: 1, status: "inactive_awaiting_clinical_approval" },
      { id: "rule-reminder-cadence", name: "Reminder cadence rules", version: 1, status: "inactive_awaiting_clinical_approval" },
    ],
    integrations: [
      { id: "int-ehr", name: "Hospital EHR", state: "simulated_not_connected", note: "No interface spec or test environment approved." },
      { id: "int-sched", name: "Appointment scheduling", state: "simulated_not_connected", note: "Requests cannot be confirmed until connected." },
      { id: "int-sms", name: "SMS / WhatsApp notifications", state: "simulated_not_connected", note: "No messages are sent." },
      { id: "int-ai", name: "AI education assistant", state: "simulated_not_connected", note: "No external AI calls; awaiting approval." },
    ],
    audit: [],
  };
}
