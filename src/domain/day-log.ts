import { clock } from "./care-view";
import type { DayEvent, DayNumbers } from "./care-foundation";

/** What each kind of user is called, everywhere. */
export const ROLE_NAME: Record<string, string> = {
  patient: "Patient",
  caregiver: "Family",
  clinician: "Doctor",
  coordinator: "Care coordinator",
  admin: "Floor manager",
};
const STATE: Record<string, string> = {
  available: "available again",
  in_theatre: "in theatre",
  running_late: "running late",
  on_leave: "on leave today",
  free: "free",
  in_use: "in use",
  cleaning: "being cleaned",
};
/** One line of the shared day. No reading, symptom or result is ever named here, because staff who aren't clinical see it. */
export const eventText = (e: DayEvent, mine = false): string => {
  const first = e.about.replace(/^Dr\. /, "").split(" ")[0] ?? "";
  const her = mine ? "your" : `${first}’s`;
  const to = mine ? "you" : first;
  switch (e.action) {
    case "reading_added":
      return e.role === "patient" ? "Sent a reading from home" : `Added ${her} check-up`;
    case "symptom_reported":
      return mine ? "Sent a report to your doctor" : "Sent a report to her doctor";
    case "alert_answered":
      return `Replied to ${to}`;
    case "day_status_changed": {
      const [state = "", from = "", until = ""] = e.detail.split("|");
      const time =
        from && until
          ? `, ${clock(from)} to ${clock(until)}`
          : until
            ? ` until ${clock(until)}`
            : "";
      return `Marked ${e.about} ${STATE[state] ?? state}${time}`;
    }
    case "visit_times_offered":
      return `Offered ${to} new times`;
    case "visit_moved":
      return e.role === "patient"
        ? `Chose ${e.detail ? clock(e.detail) : "a new time"}`
        : `Moved ${her} visit${e.detail ? ` to ${clock(e.detail)}` : ""}`;
    case "visit_other_day_asked":
      return "Asked for another day";
    case "visit_cancelled":
    case "visit_cancelled_by_mother":
      return "Cancelled a visit";
    case "visit_moved_later":
      return `Agreed another day with ${to}`;
    case "visit_doctor_asked":
      return `Asked a doctor about ${her} visit`;
    case "visit_doctor_decided":
      return `Decided when ${mine ? "you" : first} should be seen`;
    case "visit_mother_told":
      return `Called ${to}`;
    case "visit_call_no_answer":
      return `Called ${to}, no answer`;
    case "visit_booked_by_mother":
      return "Booked her next visit".replace("her", mine ? "your" : "her");
    case "visit_changed_by_mother":
      return "Changed a visit time";
    case "visit_rebook":
      return `Booked ${to} a new visit`;
    case "question_saved":
      return "Asked her doctor a question".replace("her", mine ? "your" : "her");
    case "question_answered":
      return `Answered ${her} question`;
    case "task_done":
      return `Finished a call or task for ${to}`;
    case "visits_imported": {
      // Counts only. The sheet's names and phones never reach this line.
      const [added = 0, changed = 0] = e.detail.split("|").map(Number);
      const visits = (n: number) => `${n} ${n === 1 ? "visit" : "visits"}`;
      if (!added && changed) return `Changed ${visits(changed)} from a sheet`;
      return `Added ${visits(added)} from a sheet${changed ? ` and changed ${changed}` : ""}`;
    }
    case "plan_change_approved":
      return `Approved extra care for ${to}`;
    default:
      return "Updated the day";
  }
};
/** Adds up several days. */
export const addUp = (days: DayNumbers[]) =>
  days.reduce(
    (sum, d) => ({
      visits: sum.visits + d.visits,
      affected: sum.affected + d.affected,
      sorted: sum.sorted + d.sorted,
      reports: sum.reports + d.reports,
      reports_on_time: sum.reports_on_time + d.reports_on_time,
      home_readings: sum.home_readings + d.home_readings,
      booked_by_mothers: sum.booked_by_mothers + d.booked_by_mothers,
    }),
    {
      visits: 0,
      affected: 0,
      sorted: 0,
      reports: 0,
      reports_on_time: 0,
      home_readings: 0,
      booked_by_mothers: 0,
    },
  );
