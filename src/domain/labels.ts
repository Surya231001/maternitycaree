import type { AppointmentRequest, AppointmentStatus, CarePlanStatus, TriageClass } from "./types";

export const TRIAGE_LABEL: Record<TriageClass, string> = {
  routine: "Routine",
  non_urgent_review: "Non-urgent review",
  urgent_clinical_contact: "Urgent clinical contact",
  emergency_now: "EMERGENCY NOW",
};

export const APPT_LABEL: Record<AppointmentStatus, string> = {
  requested: "Request received — not confirmed",
  forwarded_to_scheduling: "Sent to scheduling — not confirmed",
  declined: "Declined",
  confirmed_by_hospital: "Confirmed (simulated)",
};

export const PLAN_LABEL: Record<CarePlanStatus, string> = {
  draft: "Draft",
  pending_approval: "Needs second-clinician approval",
  published: "Published",
  superseded: "Superseded",
  withdrawn: "Withdrawn",
};

export const APPT_KIND_LABEL: Record<AppointmentRequest["kind"], string> = {
  booking: "New appointment",
  reschedule: "Reschedule",
};

export const APPT_TONE: Record<AppointmentStatus, "warn" | "info" | "neutral" | "ok"> = {
  requested: "warn",
  forwarded_to_scheduling: "info",
  declined: "neutral",
  confirmed_by_hospital: "ok",
};

export const LANGUAGE_LABEL: Record<string, string> = { en: "English" };

const fmt = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  dateStyle: "medium",
  timeStyle: "short",
});
const fmtDate = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium" });
/** All times shown in India Standard Time; stored as UTC ISO strings. */
export const formatDateTime = (iso: string) => `${fmt.format(new Date(iso))} IST`;
export const formatDate = (iso: string) => fmtDate.format(new Date(iso));
