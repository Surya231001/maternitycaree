import { describe, expect, it } from "vitest";
import {
  ageLabel,
  allVisits,
  dueLabel,
  isLate,
  isShared,
  missedSteps,
  nextStep,
  pregnancyWeeks,
  stepsThisWeek,
  upcomingVisits,
  visitDateProblem,
  visitStatus,
} from "@/domain/care-view";
import { careWriteSchema } from "@/domain/care-foundation";

const T = "2026-12-22"; // a Tuesday
const step = (id: string, due_end: string, status: string) => ({ id, due_end, status });

describe("Today wording", () => {
  it("counts Asha as 28 weeks when her due date is 84 days away", () => {
    expect(pregnancyWeeks("2027-03-16", T)).toBe(28);
  });
  it("counts Meenakshi as 12 weeks when her due date is 196 days away", () => {
    expect(pregnancyWeeks("2027-07-06", T)).toBe(12);
  });
  it("says a step two days away is due in 2 days", () => {
    expect(dueLabel("2026-12-24", T)).toBe("due in 2 days");
    expect(dueLabel(T, T)).toBe("due today");
    expect(dueLabel("2026-12-20", T)).toBe("was due 2 days ago");
  });
  it("describes a baby born 35 days ago as 5 weeks old and 10 days ago as 10 days old", () => {
    expect(ageLabel("2026-11-17", T)).toBe("5 weeks old");
    expect(ageLabel("2026-12-12", T)).toBe("10 days old");
  });
});

describe("care steps", () => {
  const steps = [
    step("a", "2026-12-08", "done"),
    step("b", "2026-12-28", "confirmed"),
    step("c", "2026-12-24", "next"),
    step("d", "2027-01-19", "upcoming"),
    step("e", "2026-12-15", "missed"),
  ];
  it("uses the step the care team marked next", () => {
    expect(nextStep(steps)?.["id"]).toBe("c");
  });
  it("falls back to the earliest step still to come, never a done or missed one", () => {
    expect(nextStep(steps.filter((s) => s["status"] !== "next"))?.["id"]).toBe("b");
  });
  it("lists missed steps separately", () => {
    expect(missedSteps(steps).map((s) => s["id"])).toEqual(["e"]);
  });
  it("gives the caregiver only open steps due within seven days", () => {
    expect(stepsThisWeek(steps, T).map((s) => s["id"])).toEqual(["c", "b"]);
  });
});

describe("visits", () => {
  it("never reads as booked before it is confirmed", () => {
    expect(visitStatus("requested")).toMatchObject({
      booked: false,
      text: "Request received. This visit isn’t booked yet.",
    });
    expect(visitStatus("sent_to_scheduling").booked).toBe(false);
    expect(visitStatus("confirmed")).toMatchObject({
      booked: true,
      text: "Your visit is confirmed.",
    });
  });
  it("accepts a request only from tomorrow, within six months, Monday to Saturday", () => {
    expect(visitDateProblem(T, T)).toBeDefined();
    expect(visitDateProblem("2026-12-21", T)).toBeDefined();
    expect(visitDateProblem("2026-12-27", T)).toMatch(/Sundays/); // a Sunday
    expect(visitDateProblem("2027-07-01", T)).toBeDefined();
    expect(visitDateProblem("not-a-date", T)).toBeDefined();
    expect(visitDateProblem("2026-12-23", T)).toBeUndefined();
  });
  it("leaves missed and cancelled visits out of what is coming up", () => {
    const visits = [
      { id: "1", status: "missed", requested_for: "2026-12-20T05:30:00Z" },
      { id: "2", status: "requested", requested_for: "2027-01-11T03:30:00Z" },
      { id: "3", status: "confirmed", confirmed_for: "2026-12-28T05:00:00Z" },
      { id: "4", status: "cancelled", requested_for: "2026-12-29T03:30:00Z" },
    ];
    expect(upcomingVisits(visits, T).map((v) => v["id"])).toEqual(["3", "2"]);
  });
});

describe("sharing", () => {
  const consents = [
    { patient_id: "asha", grantee_id: "ravi", category: "visits", status: "granted" },
    { patient_id: "asha", grantee_id: "ravi", category: "care_plan", status: "withdrawn" },
    { patient_id: "asha", grantee_id: "ravi", category: "symptom_reports", status: "not_granted" },
  ];
  it("treats only a granted category as shared", () => {
    expect(isShared(consents, "asha", "ravi", "visits")).toBe(true);
    expect(isShared(consents, "asha", "ravi", "care_plan")).toBe(false);
    expect(isShared(consents, "asha", "ravi", "symptom_reports")).toBe(false);
    expect(isShared(consents, "asha", "someone-else", "visits")).toBe(false);
  });
  it("refuses a request to share symptom reports", () => {
    const attempt = {
      action: "set_sharing",
      grantee_id: "ravi",
      category: "symptom_reports",
      granted: true,
    };
    expect(careWriteSchema.safeParse(attempt).success).toBe(false);
    expect(careWriteSchema.safeParse({ ...attempt, category: "visits" }).success).toBe(true);
  });
  it("limits a saved question to 500 characters", () => {
    const base = { action: "save_question", request_key: "0b1c2d3e-0000-4000-8000-000000000000" };
    expect(careWriteSchema.safeParse({ ...base, question: "x".repeat(500) }).success).toBe(true);
    expect(careWriteSchema.safeParse({ ...base, question: "x".repeat(501) }).success).toBe(false);
    expect(careWriteSchema.safeParse({ ...base, question: "   " }).success).toBe(false);
  });
});

import {
  GUIDANCE,
  isSunday,
  sortQueue,
  urgencyFor,
  visitColumn,
  waitingLabel,
  isPastDue,
} from "@/domain/care-view";
describe("symptom rules", () => {
  const headache = [
    { severity: "severe", urgency: "urgent" },
    { severity: "mild,moderate", urgency: "same_day" },
  ];
  const backache = [
    { severity: "mild,moderate", urgency: "routine" },
    { severity: "severe", urgency: "same_day" },
  ];
  it("makes heavy bleeding urgent at any severity", () => {
    expect(urgencyFor([{ severity: "any", urgency: "urgent" }], "mild")).toBe("urgent");
  });
  it("makes a headache urgent only when severe", () => {
    expect(urgencyFor(headache, "severe")).toBe("urgent");
    expect(urgencyFor(headache, "moderate")).toBe("same_day");
  });
  it("turns a routine symptom marked severe into same_day", () => {
    expect(urgencyFor(backache, "mild")).toBe("routine");
    expect(urgencyFor(backache, "severe")).toBe("same_day");
  });
  it("uses the highest urgency when rules conflict, and same_day when none match", () => {
    expect(urgencyFor([...backache, { severity: "any", urgency: "urgent" }], "mild")).toBe(
      "urgent",
    );
    expect(urgencyFor([], "mild")).toBe("same_day");
  });
  it("keeps the exact urgent wording", () => {
    expect(GUIDANCE.urgent.title).toBe("This needs care now.");
    expect(GUIDANCE.urgent.body).toBe(
      "Call 112 or go to the nearest emergency department. Don’t wait for a reply here.",
    );
  });
});
describe("staff work", () => {
  it("puts urgent reports first, then the longest waiting, closed last", () => {
    const q = [
      {
        id: "routine-old",
        urgency: "routine",
        status: "saved",
        created_at: "2026-12-19T00:00:00Z",
      },
      {
        id: "closed-urgent",
        urgency: "urgent",
        status: "closed",
        created_at: "2026-12-10T00:00:00Z",
      },
      { id: "urgent-new", urgency: "urgent", status: "saved", created_at: "2026-12-22T06:00:00Z" },
      { id: "urgent-old", urgency: "urgent", status: "saved", created_at: "2026-12-22T05:00:00Z" },
      { id: "same-day", urgency: "same_day", status: "seen", created_at: "2026-12-22T01:00:00Z" },
    ];
    expect(sortQueue(q).map((a) => a["id"])).toEqual([
      "urgent-old",
      "urgent-new",
      "same-day",
      "routine-old",
      "closed-urgent",
    ]);
  });
  it("labels waiting time and overdue from the stored times", () => {
    const now = new Date("2026-12-22T06:25:00Z");
    expect(waitingLabel("2026-12-22T06:00:00Z", now)).toBe("25 min");
    expect(waitingLabel("2026-12-22T01:25:00Z", now)).toBe("5 h");
    expect(isPastDue("2026-12-22T06:15:00Z", now)).toBe(true);
    expect(isPastDue("2026-12-22T07:00:00Z", now)).toBe(false);
  });
  it("keeps a visit out of Done until it is confirmed, declined or cancelled", () => {
    expect(visitColumn("requested")).toBe("to_do");
    expect(visitColumn("missed")).toBe("to_do");
    expect(visitColumn("sent_to_scheduling")).toBe("waiting");
    expect(visitColumn("confirmed")).toBe("done");
  });
  it("knows a Sunday", () => {
    expect(isSunday("2026-12-27")).toBe(true);
    expect(isSunday("2026-12-28")).toBe(false);
  });
});

describe("one list of visits", () => {
  const line = (over: object) =>
    ({
      id: "day-ritu",
      patient_id: "ritu",
      kind: "Follow-up visit",
      doctor_id: "doc-meera",
      time: "11:30",
      state: "booked",
      later_on: null,
      later_time: null,
      ...over,
    }) as never;
  const day = (over = {}) => ({
    date: "2026-12-23",
    visits: [line(over)],
    status: [{ id: "doc-meera", name: "Dr. Meera Iyer" }],
  });
  const booking = (over = {}) => ({
    id: "b",
    patient_id: "ritu",
    child_id: null,
    type: "scan",
    status: "confirmed",
    requested_for: "2026-12-23T04:00:00Z",
    confirmed_for: "2026-12-23T04:00:00Z",
    ...over,
  });
  it("shows today's visit beside later bookings", () => {
    const list = allVisits([booking({ confirmed_for: "2026-12-29T04:00:00Z" })], day());
    expect(list.map((v) => v["id"])).toEqual(["b", "day-ritu"]);
    expect(upcomingVisits(list, "2026-12-23")[0]).toMatchObject({
      id: "day-ritu",
      location: "Dr. Meera Iyer",
    });
  });
  it("lets the board replace a booking for today, but never a baby's or another mother's", () => {
    expect(allVisits([booking()], day()).map((v) => v["id"])).toEqual(["day-ritu"]);
    expect(allVisits([booking({ child_id: "baby" })], day())).toHaveLength(2);
    expect(allVisits([booking({ patient_id: "asha" })], day())).toHaveLength(2);
  });
  it("never calls a visit confirmed while its time is being changed", () => {
    const status = (over: object) => allVisits([], day(over))[0]?.["status"];
    expect(status({ state: "offered" })).toBe("changing");
    expect(status({ state: "cancelled" })).toBe("cancelled");
    expect(status({ state: "later", later_on: "2026-12-24" })).toBe("requested");
    expect(status({ state: "later", later_on: "2026-12-24", later_time: "10:00" })).toBe(
      "confirmed",
    );
  });
});

describe("late replies", () => {
  const now = new Date("2026-12-23T10:00:00Z");
  const past = "2026-12-23T09:00:00Z";
  it("counts a report as late until someone replies, even after a doctor opened it", () => {
    expect(isLate({ status: "saved", due_at: past }, now)).toBe(true);
    expect(isLate({ status: "seen", due_at: past }, now)).toBe(true);
    expect(isLate({ status: "answered", due_at: past }, now)).toBe(false);
    expect(isLate({ status: "seen", due_at: "2026-12-23T11:00:00Z" }, now)).toBe(false);
  });
});
