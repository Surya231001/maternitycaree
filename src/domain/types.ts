// Typed domain model for the demo-mode prototype. All records are synthetic.

export type Role = "patient" | "caregiver" | "clinician" | "operations" | "security_admin";

export interface Persona {
  id: string;
  name: string;
  role: Role;
  sessionId: string;
  revoked: boolean;
  /** Patient personas: their own mother record. */
  patientId?: string | undefined;
  /** Clinicians: assigned patient records. */
  assignedPatientIds?: string[];
}

export type RecordKind = "mother" | "child";
export type CareException = "none" | "pregnancy_loss" | "stillbirth" | "nicu" | "transfer";

export interface PatientRecord {
  id: string;
  kind: RecordKind;
  displayName: string;
  motherId?: string | undefined;
  /** Child records: date of birth (YYYY-MM-DD). */
  birthDate?: string | undefined;
  careException: CareException;
  bereavementReview: boolean;
  sharingHold: boolean;
  synthetic: true;
}

export interface CaregiverLink {
  id: string;
  caregiverId: string;
  patientId: string;
  active: boolean;
}

export interface ConsentPolicy {
  id: string;
  version: number;
  title: string;
  summary: string;
  required: boolean;
}

export interface ConsentRecord {
  id: string;
  patientId: string;
  policyId: string;
  version: number;
  decision: "granted" | "withdrawn";
  at: string;
  actorId: string;
}

export type DatingSource = "lmp" | "ultrasound" | "clinician_confirmed";

export interface DatingRecord {
  id: string;
  patientId: string;
  source: DatingSource;
  /** For lmp: last menstrual period date. Otherwise: estimated due date. */
  anchorDate: string;
  recordedAt: string;
  recordedBy: string;
  note?: string | undefined;
}

export type SelfReportedSeverity = "mild" | "moderate" | "severe";

export interface SymptomEntry {
  id: string;
  patientId: string;
  symptom: string;
  severity: SelfReportedSeverity;
  onsetAt: string;
  recordedAt: string;
  recordedBy: string;
  notes: string;
  correctionOf?: string | undefined;
}

/** W-01: clinical triage class, separate from operational priority. */
export const TRIAGE_CLASSES = [
  "routine",
  "non_urgent_review",
  "urgent_clinical_contact",
  "emergency_now",
] as const;
export type TriageClass = (typeof TRIAGE_CLASSES)[number];
export type OperationalPriority = "standard" | "expedite";
export type AlertStatus = "open" | "acknowledged" | "escalated" | "closed";

export interface AlertEvent {
  at: string;
  actorId: string;
  type: "queued" | "triage_set" | "priority_set" | "acknowledged" | "escalated" | "closed";
  detail?: string | undefined;
}

export interface Alert {
  id: string;
  patientId: string;
  symptomEntryId?: string | undefined;
  /** null = not yet assessed by a clinician. Never set automatically. */
  triageClass: TriageClass | null;
  priority: OperationalPriority;
  status: AlertStatus;
  createdAt: string;
  /** When the alert appeared in the staff queue. Not evidence the patient saw anything. */
  queuePresentedAt: string;
  events: AlertEvent[];
}

/** W-03: safety review is its own linked record. */
export interface SafetyReview {
  id: string;
  alertId: string;
  reviewerId: string;
  decision: "no_further_action" | "follow_up_required" | "escalated_offline";
  rationale: string;
  at: string;
}

export interface SafetyMessage {
  id: string;
  version: number;
  language: string;
  text: string;
  status: "approved_by_workflow" | "awaiting_translation_approval";
}

/** W-02: immutable record of exactly what the patient was shown. */
export interface MessagePresentation {
  readonly id: string;
  readonly patientId: string;
  readonly symptomEntryId?: string | undefined;
  readonly alertId?: string | undefined;
  readonly messageId: string;
  readonly version: number;
  readonly language: string;
  readonly text: string;
  readonly channel: "in_app";
  readonly presentedAt: string;
  readonly outcome: "displayed";
}

export interface MessageAcknowledgement {
  readonly id: string;
  readonly presentationId: string;
  readonly at: string;
  readonly actorId: string;
}

export interface ContentItem {
  id: string;
  title: string;
  version: number;
  category: "using_the_app" | "pregnancy" | "postpartum" | "newborn";
  status: "approved_non_clinical" | "awaiting_clinical_approval";
  body: string;
  requiresAck: boolean;
}

export interface ContentAck {
  id: string;
  contentId: string;
  version: number;
  patientId: string;
  at: string;
}

export type CarePlanStatus =
  "draft" | "pending_approval" | "published" | "superseded" | "withdrawn";

export interface CarePlan {
  id: string;
  patientId: string;
  version: number;
  status: CarePlanStatus;
  items: string[];
  authorId: string;
  approverId?: string | undefined;
  updatedAt: string;
}

export interface Task {
  id: string;
  patientId: string;
  title: string;
  due: string;
  owner: "patient" | "operations" | "clinician";
  status: "open" | "done";
  /** The to-do is hidden once this consent policy is granted. */
  consentPolicyId?: string | undefined;
}

export type AppointmentStatus =
  "requested" | "forwarded_to_scheduling" | "declined" | "confirmed_by_hospital";

export interface AppointmentRequest {
  id: string;
  patientId: string;
  kind: "booking" | "reschedule";
  preferredDate: string;
  reason: string;
  status: AppointmentStatus;
  createdAt: string;
  confirmationRef?: string | undefined;
}

export interface Reminder {
  id: string;
  patientId: string;
  title: string;
  category: "pregnancy" | "postpartum" | "newborn" | "general";
  suppressed: boolean;
  suppressReason?: string | undefined;
}

export type IncidentKind =
  "wrong_record" | "caregiver_identity" | "bereavement_mother" | "bereavement_child";

export interface Incident {
  id: string;
  kind: IncidentKind;
  patientIds: string[];
  reportedBy: string;
  description: string;
  at: string;
  status: "open" | "resolved";
  proposedAction?: { type: "revoke_caregiver_access"; proposedBy: string } | undefined;
  resolution?: { by: string; decision: "lift_hold" | "keep_hold"; at: string };
}

export interface ImmunizationEntry {
  id: string;
  schedule: "UIP" | "IAP";
  label: string;
  status: "awaiting_clinical_approval";
}

export interface AuditEvent {
  id: string;
  at: string;
  actorId: string;
  action: string;
  entity: string;
  entityId: string;
  detail?: string | undefined;
}

export interface Integration {
  id: string;
  name: string;
  state: "simulated_not_connected";
  note: string;
}

export interface SafetyRule {
  id: string;
  name: string;
  version: number;
  status: "inactive_awaiting_clinical_approval";
}

export interface DemoState {
  currentPersonaId: string;
  personas: Persona[];
  patients: PatientRecord[];
  caregiverLinks: CaregiverLink[];
  consentPolicies: ConsentPolicy[];
  consents: ConsentRecord[];
  dating: DatingRecord[];
  symptoms: SymptomEntry[];
  alerts: Alert[];
  reviews: SafetyReview[];
  messages: SafetyMessage[];
  presentations: MessagePresentation[];
  messageAcks: MessageAcknowledgement[];
  content: ContentItem[];
  contentAcks: ContentAck[];
  carePlans: CarePlan[];
  tasks: Task[];
  appointments: AppointmentRequest[];
  reminders: Reminder[];
  incidents: Incident[];
  immunizations: ImmunizationEntry[];
  rules: SafetyRule[];
  integrations: Integration[];
  audit: AuditEvent[];
}
