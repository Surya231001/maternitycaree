import { describe, expect, it } from "vitest";
import { eventText } from "@/domain/day-log";

const e = (action: string, more = {}) => ({
  id: "1",
  at: "2026-12-23T04:00:00Z",
  actor: "Sam Thomas",
  role: "admin",
  action,
  count: 1,
  about: "Dr. Meera Iyer",
  detail: "",
  ...more,
});
describe("shared day", () => {
  it("says who, what and when in plain words", () => {
    expect(eventText(e("day_status_changed", { detail: "in_theatre|11:00|14:00" }))).toBe(
      "Marked Dr. Meera Iyer in theatre, 11:00 am to 2:00 pm",
    );
    expect(
      eventText(e("visit_moved", { role: "patient", about: "Ritu Sharma", detail: "12:00" })),
    ).toBe("Chose 12:00 pm");
    expect(eventText(e("visit_times_offered", { role: "coordinator", about: "Ritu Sharma" }))).toBe(
      "Offered Ritu new times",
    );
    expect(eventText(e("alert_answered", { role: "clinician", about: "Ritu Sharma" }), true)).toBe(
      "Replied to you",
    );
  });
  it("never names a reading or symptom to staff", () => {
    for (const a of ["reading_added", "symptom_reported", "alert_answered"])
      expect(eventText(e(a, { role: "patient", about: "Ritu Sharma" }))).not.toMatch(
        /pressure|sugar|high|headache|bleed/i,
      );
  });
});

describe("an imported sheet in What happened today", () => {
  const imp = (detail: string) =>
    eventText(e("visits_imported", { role: "coordinator", about: "", detail }));
  it("says how many visits were added, with no names", () => {
    expect(imp("3|0")).toBe("Added 3 visits from a sheet");
    expect(imp("1|0")).toBe("Added 1 visit from a sheet");
  });
  it("adds the changed times", () => {
    expect(imp("3|1")).toBe("Added 3 visits from a sheet and changed 1");
    expect(imp("0|2")).toBe("Changed 2 visits from a sheet");
  });
});
