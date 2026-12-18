import type { DatingRecord, DemoState, Task } from "./types";
import { addDays, daysBetween } from "./dates";
import { currentDating, hasActiveConsent } from "./store";

export const TERM_DAYS = 280;

export interface PregnancyStatus {
  source: DatingRecord["source"];
  /** Estimated due date (YYYY-MM-DD). For LMP dating: last period + 280 days. */
  dueDate: string;
  /** true until a clinician has confirmed the dating. */
  provisional: boolean;
  /** null when the dates put today before the pregnancy started or beyond 44 weeks. */
  gestationalAge: { totalDays: number; weeks: number; days: number; trimester: 1 | 2 | 3 } | null;
}

/**
 * Single authoritative gestational-age calculation, from the current dating
 * record (clinician-confirmed > ultrasound > LMP). Display only: uses the
 * standard 280-day dating convention and the conventional trimester split
 * (1st to 13w6d, 2nd 14w0d–27w6d, 3rd from 28w0d). Drives no clinical rule.
 */
export function pregnancyStatus(
  dating: DatingRecord[],
  patientId: string,
  today: string,
): PregnancyStatus | null {
  const cur = currentDating(dating, patientId);
  if (!cur) return null;
  const { source, anchorDate } = cur.record;
  const dueDate = source === "lmp" ? addDays(anchorDate, TERM_DAYS) : anchorDate;
  const totalDays = TERM_DAYS - daysBetween(today, dueDate);
  const inRange = totalDays >= 0 && totalDays <= 44 * 7;
  const weeks = Math.floor(totalDays / 7);
  return {
    source,
    dueDate,
    provisional: !cur.confirmed,
    gestationalAge: inRange
      ? { totalDays, weeks, days: totalDays % 7, trimester: weeks < 14 ? 1 : weeks < 28 ? 2 : 3 }
      : null,
  };
}

/** Time since birth for a child record, in whole weeks and days. */
export function ageSinceBirth(birthDate: string, today: string) {
  const totalDays = daysBetween(birthDate, today);
  if (totalDays < 0) return null;
  return { totalDays, weeks: Math.floor(totalDays / 7), days: totalDays % 7 };
}

export const isOverdue = (task: Pick<Task, "status" | "due">, today: string) =>
  task.status === "open" && task.due < today;

/**
 * A patient's own to-dos (her record and her children's). A to-do tied to a
 * consent policy disappears once that consent is granted at the current version.
 */
export function patientTodos(state: DemoState, patientId: string, today: string) {
  const ids = state.patients
    .filter((p) => p.id === patientId || p.motherId === patientId)
    .map((p) => p.id);
  return state.tasks
    .filter((t) => t.owner === "patient" && ids.includes(t.patientId))
    .filter((t) => !t.consentPolicyId || !hasActiveConsent(state, patientId, t.consentPolicyId))
    .map((t) => ({ ...t, overdue: isOverdue(t, today) }));
}
