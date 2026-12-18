import { buildFixtures } from "./fixtures";
import type {
  Alert,
  AppointmentRequest,
  CareException,
  DatingRecord,
  DatingSource,
  DemoState,
  IncidentKind,
  MessagePresentation,
  OperationalPriority,
  Persona,
  Role,
  SafetyReview,
  SelfReportedSeverity,
  TriageClass,
} from "./types";
import { TRIAGE_CLASSES } from "./types";

export class AccessError extends Error {}
export class ValidationError extends Error {}
export class IntegrationUnavailableError extends Error {}

const DATING_RANK: Record<DatingSource, number> = { clinician_confirmed: 3, ultrasound: 2, lmp: 1 };

/** Single authoritative dating selection: clinician-confirmed > ultrasound > LMP, newest within a source. */
export function currentDating(records: DatingRecord[], patientId: string) {
  const list = records
    .filter((r) => r.patientId === patientId)
    .sort(
      (a, b) =>
        DATING_RANK[b.source] - DATING_RANK[a.source] || b.recordedAt.localeCompare(a.recordedAt),
    );
  const top = list[0];
  if (!top) return null;
  return { record: top, confirmed: top.source === "clinician_confirmed", history: list };
}

export function latestConsent(state: DemoState, patientId: string, policyId: string) {
  // Records are appended chronologically, so the last one is current.
  return state.consents.filter((c) => c.patientId === patientId && c.policyId === policyId).at(-1);
}

export function hasActiveConsent(state: DemoState, patientId: string, policyId: string) {
  const policy = state.consentPolicies.find((p) => p.id === policyId);
  const c = latestConsent(state, patientId, policyId);
  return !!c && !!policy && c.decision === "granted" && c.version === policy.version;
}

function linkedIds(state: DemoState, patientId: string) {
  const p = state.patients.find((x) => x.id === patientId);
  if (!p) return [patientId];
  const motherId = p.kind === "mother" ? p.id : p.motherId!;
  return [motherId, ...state.patients.filter((x) => x.motherId === motherId).map((x) => x.id)];
}

/** Relationship-based access; never trusts a browser-supplied patient ID alone. */
export function canViewPatient(
  state: DemoState,
  actor: Persona,
  patientId: string,
  area: "clinical" | "operational" = "clinical",
) {
  if (actor.revoked) return false;
  const rec = state.patients.find((p) => p.id === patientId);
  if (!rec) return false;
  switch (actor.role) {
    case "patient":
      return rec.id === actor.patientId || rec.motherId === actor.patientId;
    case "caregiver": {
      const mother = rec.kind === "mother" ? rec.id : rec.motherId!;
      const motherRec = state.patients.find((p) => p.id === mother)!;
      if (motherRec.sharingHold || rec.sharingHold || motherRec.bereavementReview) return false;
      if (!hasActiveConsent(state, mother, "cp-caregiver")) return false;
      return state.caregiverLinks.some(
        (l) => l.caregiverId === actor.id && l.patientId === mother && l.active,
      );
    }
    case "clinician":
      return !!actor.assignedPatientIds?.includes(patientId);
    case "operations":
      return area === "operational";
    case "security_admin":
      return false;
  }
}

export function visiblePatients(
  state: DemoState,
  actor: Persona,
  area: "clinical" | "operational" = "clinical",
) {
  return state.patients.filter((p) => canViewPatient(state, actor, p.id, area));
}

export function createDemoStore(opts: { now?: () => Date } = {}) {
  const seed = () => buildFixtures(opts.now ? opts.now() : new Date());
  let state: DemoState = seed();
  const listeners = new Set<() => void>();
  const now = () => (opts.now ? opts.now() : new Date()).toISOString();
  let seq = 0;
  const id = (p: string) => `${p}-${Date.now().toString(36)}-${++seq}`;

  const mutate = <T>(fn: (s: DemoState) => T): T => {
    const draft = structuredClone(state);
    const out = fn(draft);
    state = draft;
    listeners.forEach((l) => l());
    return out;
  };
  const actorOf = (s: DemoState, actorId: string, roles?: Role[]) => {
    const a = s.personas.find((p) => p.id === actorId);
    if (!a || a.revoked)
      throw new AccessError("This account's access has been revoked or does not exist.");
    if (roles && !roles.includes(a.role))
      throw new AccessError("Your role is not permitted to do this.");
    return a;
  };
  const audit = (
    s: DemoState,
    actorId: string,
    action: string,
    entity: string,
    entityId: string,
    detail?: string,
  ) => {
    s.audit.unshift({ id: id("au"), at: now(), actorId, action, entity, entityId, detail });
  };
  const requireView = (
    s: DemoState,
    a: Persona,
    patientId: string,
    area: "clinical" | "operational" = "clinical",
  ) => {
    if (!canViewPatient(s, a, patientId, area))
      throw new AccessError("You don't have access to this record.");
  };
  const alertOf = (s: DemoState, a: Persona, alertId: string) => {
    const al = s.alerts.find((x) => x.id === alertId);
    if (!al) throw new ValidationError("Alert not found.");
    requireView(s, a, al.patientId);
    return al;
  };
  const pushEvent = (
    al: Alert,
    actorId: string,
    type: Alert["events"][number]["type"],
    detail?: string,
  ) => al.events.push({ at: now(), actorId, type, detail });

  return {
    getState: () => state,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    reset: () => mutate((s) => Object.assign(s, seed())),
    switchPersona: (personaId: string) =>
      mutate((s) => {
        if (!s.personas.some((p) => p.id === personaId))
          throw new ValidationError("Unknown persona.");
        s.currentPersonaId = personaId;
      }),

    // Consent
    setConsent: (actorId: string, policyId: string, decision: "granted" | "withdrawn") =>
      mutate((s) => {
        const a = actorOf(s, actorId, ["patient"]);
        const policy = s.consentPolicies.find((p) => p.id === policyId);
        if (!policy) throw new ValidationError("Unknown consent policy.");
        if (policy.required && decision === "withdrawn")
          throw new ValidationError("This agreement is required to use the prototype.");
        const rec = {
          id: id("con"),
          patientId: a.patientId!,
          policyId,
          version: policy.version,
          decision,
          at: now(),
          actorId,
        };
        s.consents.push(rec);
        audit(
          s,
          actorId,
          `consent_${decision}`,
          "consent",
          rec.id,
          `${policyId} v${policy.version}`,
        );
        return rec;
      }),

    // Dating
    recordDating: (
      actorId: string,
      patientId: string,
      source: DatingSource,
      anchorDate: string,
      note?: string,
    ) =>
      mutate((s) => {
        const a = actorOf(s, actorId, ["patient", "clinician"]);
        requireView(s, a, patientId);
        if (a.role === "patient" && source !== "lmp")
          throw new AccessError("Only a clinician can record ultrasound or confirmed dates.");
        if (!/^\d{4}-\d{2}-\d{2}$/.test(anchorDate) || Number.isNaN(Date.parse(anchorDate)))
          throw new ValidationError("Enter a valid date.");
        if (s.patients.find((p) => p.id === patientId)?.kind !== "mother")
          throw new ValidationError("Pregnancy dating applies to the mother's record.");
        const r: DatingRecord = {
          id: id("d"),
          patientId,
          source,
          anchorDate,
          recordedAt: now(),
          recordedBy: actorId,
          note,
        };
        s.dating.push(r);
        audit(s, actorId, "dating_recorded", "dating", r.id, source);
        return r;
      }),

    // Symptoms
    submitSymptom: (
      actorId: string,
      input: {
        patientId: string;
        symptom: string;
        severity: SelfReportedSeverity;
        onsetAt: string;
        notes?: string | undefined;
        correctionOf?: string | undefined;
      },
    ) =>
      mutate((s) => {
        const a = actorOf(s, actorId, ["patient"]);
        requireView(s, a, input.patientId);
        const mother = linkedIds(s, input.patientId)[0]!;
        if (!hasActiveConsent(s, mother, "cp-symptoms"))
          throw new ValidationError("Turn on symptom sharing in Consent before logging symptoms.");
        if (!input.symptom.trim()) throw new ValidationError("Describe the symptom.");
        if (Number.isNaN(Date.parse(input.onsetAt)))
          throw new ValidationError("Enter when it started.");
        if (Date.parse(input.onsetAt) > Date.parse(now()))
          throw new ValidationError("Start time can't be in the future.");
        if (
          input.correctionOf &&
          !s.symptoms.some((e) => e.id === input.correctionOf && e.patientId === input.patientId)
        )
          throw new ValidationError("Original entry not found.");
        const entry = {
          id: id("sx"),
          patientId: input.patientId,
          symptom: input.symptom.trim(),
          severity: input.severity,
          onsetAt: new Date(input.onsetAt).toISOString(),
          recordedAt: now(),
          recordedBy: actorId,
          notes: input.notes?.trim() ?? "",
          correctionOf: input.correctionOf,
        };
        s.symptoms.push(entry);
        // Every entry is queued for human review. No automatic triage (prototype automation gate).
        const alert: Alert = {
          id: id("al"),
          patientId: input.patientId,
          symptomEntryId: entry.id,
          triageClass: null,
          priority: "standard",
          status: "open",
          createdAt: now(),
          queuePresentedAt: now(),
          events: [],
        };
        pushEvent(alert, "system", "queued");
        s.alerts.push(alert);
        const msg = s.messages.find(
          (m) => m.id === "MSG-EMERGENCY-FALLBACK" && m.language === "en",
        )!;
        const pres: MessagePresentation = Object.freeze({
          id: id("mp"),
          patientId: input.patientId,
          symptomEntryId: entry.id,
          alertId: alert.id,
          messageId: msg.id,
          version: msg.version,
          language: msg.language,
          text: msg.text,
          channel: "in_app",
          presentedAt: now(),
          outcome: "displayed",
        });
        s.presentations.push(pres);
        audit(
          s,
          actorId,
          input.correctionOf ? "symptom_corrected" : "symptom_recorded",
          "symptom",
          entry.id,
        );
        audit(
          s,
          actorId,
          "safety_message_presented",
          "message_presentation",
          pres.id,
          `${msg.id} v${msg.version} ${msg.language}`,
        );
        return { entry, alert, presentation: pres };
      }),
    acknowledgeMessage: (actorId: string, presentationId: string) =>
      mutate((s) => {
        const a = actorOf(s, actorId, ["patient"]);
        const p = s.presentations.find((x) => x.id === presentationId);
        if (!p) throw new ValidationError("Message not found.");
        requireView(s, a, p.patientId);
        if (s.messageAcks.some((k) => k.presentationId === presentationId)) return;
        s.messageAcks.push(Object.freeze({ id: id("ack"), presentationId, at: now(), actorId }));
        audit(s, actorId, "safety_message_acknowledged", "message_presentation", presentationId);
      }),

    // Alerts
    setTriage: (actorId: string, alertId: string, triageClass: TriageClass) =>
      mutate((s) => {
        const a = actorOf(s, actorId, ["clinician"]);
        if (!TRIAGE_CLASSES.includes(triageClass))
          throw new ValidationError("Unknown triage class.");
        const al = alertOf(s, a, alertId);
        if (al.status === "closed") throw new ValidationError("Alert is closed.");
        al.triageClass = triageClass;
        pushEvent(al, actorId, "triage_set", triageClass);
        audit(s, actorId, "triage_set", "alert", alertId, triageClass);
      }),
    setPriority: (actorId: string, alertId: string, priority: OperationalPriority) =>
      mutate((s) => {
        const a = actorOf(s, actorId, ["clinician", "operations"]);
        const al = s.alerts.find((x) => x.id === alertId);
        if (!al) throw new ValidationError("Alert not found.");
        requireView(s, a, al.patientId, a.role === "operations" ? "operational" : "clinical");
        al.priority = priority;
        pushEvent(al, actorId, "priority_set", priority);
        audit(s, actorId, "priority_set", "alert", alertId, priority);
      }),
    acknowledgeAlert: (actorId: string, alertId: string) =>
      mutate((s) => {
        const a = actorOf(s, actorId, ["clinician"]);
        const al = alertOf(s, a, alertId);
        if (al.status !== "open")
          throw new ValidationError("Only open alerts can be acknowledged.");
        al.status = "acknowledged";
        pushEvent(al, actorId, "acknowledged");
        audit(s, actorId, "alert_acknowledged", "alert", alertId);
      }),
    escalateAlert: (actorId: string, alertId: string, reason: string) =>
      mutate((s) => {
        const a = actorOf(s, actorId, ["clinician"]);
        const al = alertOf(s, a, alertId);
        if (al.status === "closed") throw new ValidationError("Alert is closed.");
        if (!reason.trim()) throw new ValidationError("Give a reason for escalation.");
        al.status = "escalated";
        pushEvent(al, actorId, "escalated", reason);
        audit(s, actorId, "alert_escalated", "alert", alertId, reason);
      }),
    recordSafetyReview: (
      actorId: string,
      alertId: string,
      decision: SafetyReview["decision"],
      rationale: string,
    ) =>
      mutate((s) => {
        const a = actorOf(s, actorId, ["clinician"]);
        const al = alertOf(s, a, alertId);
        if (al.triageClass === null) throw new ValidationError("Set a triage class before review.");
        if (!rationale.trim()) throw new ValidationError("Rationale is required.");
        const r: SafetyReview = {
          id: id("rv"),
          alertId,
          reviewerId: actorId,
          decision,
          rationale: rationale.trim(),
          at: now(),
        };
        s.reviews.push(r);
        audit(s, actorId, "safety_review_recorded", "safety_review", r.id, decision);
        return r;
      }),
    closeAlert: (actorId: string, alertId: string) =>
      mutate((s) => {
        const a = actorOf(s, actorId, ["clinician"]);
        const al = alertOf(s, a, alertId);
        if (al.status === "open") throw new ValidationError("Acknowledge the alert first.");
        if (!s.reviews.some((r) => r.alertId === alertId))
          throw new ValidationError("A safety review record is required before closure.");
        al.status = "closed";
        pushEvent(al, actorId, "closed");
        audit(s, actorId, "alert_closed", "alert", alertId);
      }),

    // Content
    acknowledgeContent: (actorId: string, contentId: string) =>
      mutate((s) => {
        const a = actorOf(s, actorId, ["patient"]);
        const c = s.content.find((x) => x.id === contentId);
        if (!c || c.status !== "approved_non_clinical")
          throw new ValidationError("This content is not available yet.");
        s.contentAcks.push({
          id: id("ca"),
          contentId,
          version: c.version,
          patientId: a.patientId!,
          at: now(),
        });
        audit(s, actorId, "content_acknowledged", "content", contentId, `v${c.version}`);
      }),

    // Care plans
    draftCarePlan: (actorId: string, patientId: string, items: string[]) =>
      mutate((s) => {
        const a = actorOf(s, actorId, ["clinician"]);
        requireView(s, a, patientId);
        const clean = items.map((i) => i.trim()).filter(Boolean);
        if (!clean.length) throw new ValidationError("Add at least one item.");
        const version =
          Math.max(
            0,
            ...s.carePlans.filter((p) => p.patientId === patientId).map((p) => p.version),
          ) + 1;
        const plan = {
          id: id("plan"),
          patientId,
          version,
          status: "draft" as const,
          items: clean,
          authorId: actorId,
          updatedAt: now(),
        };
        s.carePlans.push(plan);
        audit(s, actorId, "care_plan_drafted", "care_plan", plan.id, `v${version}`);
        return plan;
      }),
    submitCarePlan: (actorId: string, planId: string) =>
      mutate((s) => {
        actorOf(s, actorId, ["clinician"]);
        const p = s.carePlans.find((x) => x.id === planId);
        if (!p || p.status !== "draft") throw new ValidationError("Only drafts can be submitted.");
        if (p.authorId !== actorId) throw new AccessError("Only the author can submit this draft.");
        p.status = "pending_approval";
        p.updatedAt = now();
        audit(s, actorId, "care_plan_submitted", "care_plan", planId);
      }),
    approveCarePlan: (actorId: string, planId: string) =>
      mutate((s) => {
        const a = actorOf(s, actorId, ["clinician"]);
        const p = s.carePlans.find((x) => x.id === planId);
        if (!p || p.status !== "pending_approval")
          throw new ValidationError("Plan is not awaiting approval.");
        requireView(s, a, p.patientId);
        if (p.authorId === actorId) throw new AccessError("A different clinician must approve.");
        s.carePlans.forEach((o) => {
          if (o.patientId === p.patientId && o.status === "published") o.status = "superseded";
        });
        p.status = "published";
        p.approverId = actorId;
        p.updatedAt = now();
        audit(s, actorId, "care_plan_published", "care_plan", planId, `v${p.version}`);
      }),
    withdrawCarePlan: (actorId: string, planId: string) =>
      mutate((s) => {
        const a = actorOf(s, actorId, ["clinician"]);
        const p = s.carePlans.find((x) => x.id === planId);
        if (!p || p.status !== "published")
          throw new ValidationError("Only published plans can be withdrawn.");
        requireView(s, a, p.patientId);
        p.status = "withdrawn";
        p.updatedAt = now();
        audit(s, actorId, "care_plan_withdrawn", "care_plan", planId);
      }),

    // Tasks
    completeTask: (actorId: string, taskId: string) =>
      mutate((s) => {
        const a = actorOf(s, actorId);
        const t = s.tasks.find((x) => x.id === taskId);
        if (!t) throw new ValidationError("Task not found.");
        const ok =
          (t.owner === "patient" && a.role === "patient") ||
          (t.owner === "operations" && a.role === "operations") ||
          (t.owner === "clinician" && a.role === "clinician");
        if (!ok) throw new AccessError("This task belongs to a different team.");
        requireView(s, a, t.patientId, a.role === "operations" ? "operational" : "clinical");
        t.status = "done";
        audit(s, actorId, "task_completed", "task", taskId);
      }),

    // Appointments
    requestAppointment: (
      actorId: string,
      input: {
        patientId: string;
        kind: AppointmentRequest["kind"];
        preferredDate: string;
        reason: string;
      },
    ) =>
      mutate((s) => {
        const a = actorOf(s, actorId, ["patient"]);
        requireView(s, a, input.patientId);
        if (Number.isNaN(Date.parse(input.preferredDate)))
          throw new ValidationError("Choose a preferred date.");
        const r: AppointmentRequest = {
          id: id("ap"),
          ...input,
          status: "requested",
          createdAt: now(),
        };
        s.appointments.push(r);
        audit(s, actorId, "appointment_requested", "appointment", r.id, input.kind);
        return r;
      }),
    forwardAppointment: (actorId: string, apptId: string) =>
      mutate((s) => {
        actorOf(s, actorId, ["operations"]);
        const r = s.appointments.find((x) => x.id === apptId);
        if (!r || r.status !== "requested")
          throw new ValidationError("Only new requests can be forwarded.");
        r.status = "forwarded_to_scheduling";
        audit(s, actorId, "appointment_forwarded", "appointment", apptId);
      }),
    declineAppointment: (actorId: string, apptId: string) =>
      mutate((s) => {
        actorOf(s, actorId, ["operations"]);
        const r = s.appointments.find((x) => x.id === apptId);
        if (!r || r.status === "declined") throw new ValidationError("Request can't be declined.");
        r.status = "declined";
        audit(s, actorId, "appointment_declined", "appointment", apptId);
      }),
    confirmAppointment: (actorId: string, apptId: string) => {
      actorOf(state, actorId, ["operations"]);
      const integ = state.integrations.find((i) => i.id === "int-sched")!;
      if (integ.state !== ("connected" as string))
        throw new IntegrationUnavailableError(
          "Scheduling system is not connected, so a confirmation can't be recorded.",
        );
      void apptId;
    },

    // Care exceptions
    setCareException: (actorId: string, patientId: string, exception: CareException) =>
      mutate((s) => {
        const a = actorOf(s, actorId, ["clinician"]);
        requireView(s, a, patientId);
        const p = s.patients.find((x) => x.id === patientId)!;
        p.careException = exception;
        if (exception === "pregnancy_loss" || exception === "stillbirth") {
          s.reminders.forEach((r) => {
            if (
              linkedIds(s, patientId).includes(r.patientId) &&
              (r.category === "pregnancy" || r.category === "newborn")
            ) {
              r.suppressed = true;
              r.suppressReason = exception;
            }
          });
        }
        audit(s, actorId, "care_exception_set", "patient", patientId, exception);
      }),

    // W-04: bereavement review
    openBereavementReview: (
      actorId: string,
      patientId: string,
      subject: "mother" | "child",
      description: string,
    ) =>
      mutate((s) => {
        const a = actorOf(s, actorId, ["clinician"]);
        requireView(s, a, patientId);
        const ids = linkedIds(s, patientId);
        ids.forEach((pid) => {
          const p = s.patients.find((x) => x.id === pid)!;
          p.bereavementReview = true;
          p.sharingHold = true;
        });
        s.reminders.forEach((r) => {
          if (ids.includes(r.patientId)) {
            r.suppressed = true;
            r.suppressReason = "bereavement_review";
          }
        });
        const kind: IncidentKind =
          subject === "mother" ? "bereavement_mother" : "bereavement_child";
        const inc = {
          id: id("inc"),
          kind,
          patientIds: ids,
          reportedBy: actorId,
          description,
          at: now(),
          status: "open" as const,
        };
        s.incidents.push(inc);
        audit(
          s,
          actorId,
          "bereavement_review_opened",
          "incident",
          inc.id,
          "reminders suppressed; sharing held; no notifications sent",
        );
        return inc;
      }),
    proposeCaregiverRevocation: (actorId: string, incidentId: string) =>
      mutate((s) => {
        actorOf(s, actorId, ["clinician", "security_admin"]);
        const inc = s.incidents.find((x) => x.id === incidentId);
        if (!inc || inc.status !== "open") throw new ValidationError("Incident not open.");
        inc.proposedAction = { type: "revoke_caregiver_access", proposedBy: actorId };
        audit(s, actorId, "caregiver_revocation_proposed", "incident", incidentId);
      }),
    approveCaregiverRevocation: (actorId: string, incidentId: string) =>
      mutate((s) => {
        actorOf(s, actorId, ["clinician", "security_admin"]);
        const inc = s.incidents.find((x) => x.id === incidentId);
        if (!inc?.proposedAction) throw new ValidationError("Nothing proposed.");
        if (inc.proposedAction.proposedBy === actorId)
          throw new AccessError("A second authorized person must approve.");
        s.caregiverLinks.forEach((l) => {
          if (inc.patientIds.includes(l.patientId)) l.active = false;
        });
        inc.proposedAction = undefined;
        audit(s, actorId, "caregiver_access_revoked", "incident", incidentId, "records retained");
      }),

    // W-04: wrong-record / caregiver identity concern
    reportConcern: (
      actorId: string,
      patientId: string,
      kind: "wrong_record" | "caregiver_identity",
      description: string,
    ) =>
      mutate((s) => {
        const a = actorOf(s, actorId, ["patient", "caregiver", "clinician", "operations"]);
        if (a.role === "patient" || a.role === "clinician") requireView(s, a, patientId);
        if (
          a.role === "caregiver" &&
          !s.caregiverLinks.some(
            (l) => l.caregiverId === a.id && l.patientId === linkedIds(s, patientId)[0]!,
          )
        )
          throw new AccessError("You are not linked to this record.");
        if (!description.trim()) throw new ValidationError("Describe the concern.");
        const ids = linkedIds(s, patientId);
        ids.forEach((pid) => (s.patients.find((x) => x.id === pid)!.sharingHold = true));
        const inc = {
          id: id("inc"),
          kind,
          patientIds: ids,
          reportedBy: actorId,
          description: description.trim(),
          at: now(),
          status: "open" as const,
        };
        s.incidents.push(inc);
        audit(s, actorId, "sensitive_sharing_hold_applied", "incident", inc.id, kind);
        return inc;
      }),
    resolveIncident: (actorId: string, incidentId: string, decision: "lift_hold" | "keep_hold") =>
      mutate((s) => {
        actorOf(s, actorId, ["clinician", "security_admin"]);
        const inc = s.incidents.find((x) => x.id === incidentId);
        if (!inc || inc.status !== "open") throw new ValidationError("Incident not open.");
        if (inc.reportedBy === actorId)
          throw new AccessError("The reporter cannot resolve their own incident.");
        if (decision === "lift_hold" && inc.kind.startsWith("bereavement"))
          throw new ValidationError("Bereavement holds stay in place pending governance policy.");
        inc.status = "resolved";
        inc.resolution = { by: actorId, decision, at: now() };
        if (decision === "lift_hold")
          inc.patientIds.forEach(
            (pid) => (s.patients.find((x) => x.id === pid)!.sharingHold = false),
          );
        audit(s, actorId, "incident_resolved", "incident", incidentId, decision);
      }),

    // Security admin (mock harness; production disabled)
    revokePersona: (actorId: string, targetId: string) =>
      mutate((s) => {
        actorOf(s, actorId, ["security_admin"]);
        if (targetId === actorId) throw new ValidationError("You can't revoke your own access.");
        const t = s.personas.find((p) => p.id === targetId);
        if (!t) throw new ValidationError("Unknown account.");
        t.revoked = true;
        audit(s, actorId, "access_revoked", "persona", targetId, "mock harness");
      }),
    restorePersona: (actorId: string, targetId: string) =>
      mutate((s) => {
        actorOf(s, actorId, ["security_admin"]);
        const t = s.personas.find((p) => p.id === targetId);
        if (!t) throw new ValidationError("Unknown account.");
        t.revoked = false;
        audit(s, actorId, "access_restored", "persona", targetId, "mock harness");
      }),
    recordAudit: (
      actorId: string,
      action: string,
      entity: string,
      entityId: string,
      detail?: string,
    ) => mutate((s) => audit(s, actorId, action, entity, entityId, detail)),
  };
}

export type DemoStore = ReturnType<typeof createDemoStore>;
