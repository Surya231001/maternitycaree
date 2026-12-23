import { describe, expect, it } from "vitest";
import type { Day, DayVisit } from "@/domain/care-foundation";
import {
  clock,
  estimate,
  freeSlots,
  lostToUs,
  problems,
  rupees,
  LEAVE_REASONS,
  OFFER,
  mayArrive,
  offerMessage,
  laterDays,
  urgentFirst,
  SIGNS,
  doctorFree,
  sortStays,
  seenToday,
  todayLine,
  stillToDo,
  suggestSlots,
  dayTag,
  callNumber,
} from "@/domain/ops";

const status = (id: string, kind: "clinic" | "doctor", state: string, more = {}) => ({
  id,
  kind,
  name: id,
  staff_id: null,
  place_id: kind === "doctor" ? "main" : null,
  state,
  from: null,
  until: null,
  theatre_id: null,
  note: "",
  updated_by: null,
  updated_at: null,
  ...more,
});
const visit = (
  id: string,
  doctor_id: string,
  time: string,
  more: Partial<DayVisit> = {},
): DayVisit => ({
  id,
  patient_id: null,
  name: id,
  phone_only: false,
  kind: "Visit",
  doctor_id,
  time,
  first_time: time,
  state: "booked",
  offers: [],
  reason: "",
  calls: 0,
  see_today: "",
  ...more,
});
const day = (over: Partial<Day> = {}): Day => ({
  date: "2026-12-22",
  status: [
    status("main", "clinic", "open"),
    status("m", "doctor", "in_theatre", { until: "14:00" }),
    status("k", "doctor", "available"),
  ],
  visits: [visit("a", "m", "11:30"), visit("b", "m", "15:00"), visit("c", "k", "12:00")],
  free: [],
  slots: [],
  hours: [],
  log: [],
  numbers: [],
  cover: null,
  rules: null,
  ...over,
});
describe("today's visit on her doctor's page", () => {
  const away = day({
    status: [status("doc-latha", "doctor", "on_leave"), status("doc-meera", "doctor", "available")],
  });
  it("agrees with the care team when her doctor is away", () => {
    const v = visit("sunita", "doc-latha", "10:00");
    expect(todayLine(away, v)).toBe(
      "Her 10:00 am visit today needs a new time. The care team is on it.",
    );
    expect(seenToday(away, v)).toBe(false);
  });
  it("shows the time when the visit can go ahead", () => {
    const v = visit("ritu", "doc-meera", "11:30");
    expect(todayLine(away, v)).toBe("Visit today at 11:30 am.");
    expect(seenToday(away, v)).toBe(true);
    expect(todayLine(away, visit("grace", "doc-latha", "10:30", { state: "arrived" }))).toBe(
      "She is here now.",
    );
  });
});

describe("the hospital's day", () => {
  it("lists only the visits a change affects", () => {
    expect(problems(day()).map((p) => p.visit.id)).toEqual(["a"]);
  });
  it("counts a closed clinic, leave and a cancellation, but not an arrival", () => {
    const closed = day({
      status: day().status.map((s) => (s.id === "main" ? { ...s, state: "closed" } : s)),
    });
    expect(problems(closed)).toHaveLength(3);
    expect(
      problems(
        day({ visits: [visit("x", "k", "10:00", { state: "cancelled", reason: "No ride" })] }),
      )[0]?.why,
    ).toContain("No ride");
    expect(
      problems(day({ visits: [visit("x", "m", "10:00", { state: "arrived" })] })),
    ).toHaveLength(0);
  });
  it("never offers a taken, offered or blocked time, and prefers later times", () => {
    const a = day().visits[0]!;
    const held = day({
      visits: [
        ...day().visits,
        visit("d", "m", "10:00", { state: "offered", offers: [{ doctor_id: "k", time: "12:30" }] }),
      ],
    });
    const keys = freeSlots(held, a).map((s) => s.doctor_id + s.time);
    for (const bad of ["k12:00", "k12:30", "m13:30", "m15:00"]) expect(keys).not.toContain(bad);
    expect(keys[0]).toBe("k13:00");
    expect(suggestSlots(day(), a)).toEqual([
      { doctor_id: "k", time: "12:30" },
      { doctor_id: "m", time: "14:00" },
    ]);
  });
  it("blocks only the visits inside the operation, not the ones before it", () => {
    const d = day({
      status: [
        status("main", "clinic", "open"),
        status("m", "doctor", "in_theatre", { from: "11:00", until: "14:00" }),
      ],
      visits: ["10:30", "11:00", "13:30", "14:00"].map((t) => visit(t, "m", t)),
    });
    expect(problems(d).map((p) => p.visit.id)).toEqual(["11:00", "13:30"]);
    expect(problems(d)[0]?.why).toBe("m is in theatre from 11:00 am to 2:00 pm");
  });
  it("lists a mother who asked for another day, and does not expect her at the old time", () => {
    const d = day({ visits: [visit("r", "m", "11:30", { state: "other_day", reason: "with m" })] });
    expect(problems(d)[0]?.why).toBe("She asked for another day, with m");
    expect(mayArrive(d)).toHaveLength(0);
  });
  it("offers nothing when every doctor is away", () => {
    const none = day({
      status: day().status.map((s) =>
        s.kind === "doctor" ? { ...s, state: "on_leave", until: null } : s,
      ),
    });
    expect(suggestSlots(none, none.visits[0]!)).toEqual([]);
  });
});
describe("results", () => {
  const r = {
    registered: 240,
    delivered_here: 132,
    left_reasons: {
      visit_changed: 19,
      no_follow_up: 18,
      no_answer: 15,
      cost: 14,
      parents_home: 27,
    },
  };
  it("counts only what the hospital can fix, and rounds down", () => {
    expect(lostToUs(r.left_reasons)).toBe(52);
    expect(estimate(r, 25, 17_400)).toEqual({
      more: 13,
      now: 55,
      then: 60,
      money: 226_200,
      fee: 18_000,
      payback: 2,
    });
    expect(estimate(r, 25, 0).payback).toBeUndefined();
    expect(estimate(r, 5, 40_000).more).toBe(2);
  });
  it("writes money and time the Indian way", () => {
    expect([rupees(520_000), rupees(12_500_000), rupees(4_000)]).toEqual([
      "₹5.2 lakh",
      "₹1.3 crore",
      "₹4,000",
    ]);
    expect([clock("09:00"), clock("12:30"), clock("14:00")]).toEqual([
      "9:00 am",
      "12:30 pm",
      "2:00 pm",
    ]);
  });
  it("puts unsure mothers first, then the ones nobody has asked", () => {
    expect(
      sortStays([
        { patient_id: "a", plan: "here", due_date: "2027-01-01" },
        { patient_id: "b", plan: "not_asked", due_date: "2027-03-01" },
        { patient_id: "c", plan: "not_asked", due_date: "2027-02-01" },
        { patient_id: "d", plan: "unsure", due_date: null },
      ]).map((x) => x.plan + (x.due_date ?? "")),
    ).toEqual(["unsure", "not_asked2027-02-01", "not_asked2027-03-01", "here2027-01-01"]);
  });
  it("asks first the mothers whose visit changed today, unless they have decided", () => {
    const stays = [
      { patient_id: "a", plan: "unsure", due_date: null },
      { patient_id: "b", plan: "not_asked", due_date: null },
      { patient_id: "c", plan: "here", due_date: null },
    ];
    expect(sortStays(stays, new Set(["b", "c"])).map((x) => x.patient_id)).toEqual(["b", "a", "c"]);
  });
  it("gives the care team something to do for every reason, and never pressure for a safety referral", () => {
    for (const reason of LEAVE_REASONS) expect(OFFER[reason].length).toBeGreaterThan(10);
    expect(OFFER["Her doctor advised a bigger hospital"]).toContain("Don’t persuade");
  });
  it("lists what is still owed from 20 weeks, and asks nothing about cost once she has chosen elsewhere", () => {
    const stay = { plan: "unsure", estimate_given: false, after_birth: "not_asked" };
    expect(stillToDo(stay, 12, false)).toEqual([]);
    expect(stillToDo(stay, 31, false)).toHaveLength(3);
    expect(stillToDo({ ...stay, estimate_given: true, after_birth: "here" }, 31, true)).toEqual([]);
    expect(stillToDo({ ...stay, plan: "elsewhere" }, 31, false)).toEqual([
      "ask about the baby’s checks",
    ]);
  });
  it("tells the front desk who may still walk in, but not mothers who cancelled or agreed a new time", () => {
    const visit = (id: string, state: DayVisit["state"], doctor_id: string) => ({
      id,
      patient_id: null,
      name: id,
      phone_only: false,
      kind: "visit",
      doctor_id,
      time: "11:30",
      first_time: "11:30",
      state,
      offers: [],
      reason: "",
      calls: 0,
      see_today: "",
    });
    const day = {
      free: [],
      slots: [],
      hours: [],
      log: [],
      numbers: [],
      cover: null,
      rules: null,
      date: "2026-12-22",
      status: [
        status("main", "clinic", "open"),
        status("away", "doctor", "on_leave"),
        status("free", "doctor", "available"),
      ],
      visits: [
        visit("a", "booked", "away"),
        visit("b", "offered", "away"),
        visit("c", "cancelled", "away"),
        { ...visit("f", "offered", "away"), reason: "You cancelled your earlier time" },
        visit("d", "moved", "free"),
        visit("e", "booked", "free"),
      ],
    };
    expect(mayArrive(day).map((v) => v.id)).toEqual(["a", "b"]);
  });
  it("holds offered times for 30 minutes only, and writes a message she can answer with a number", () => {
    const held = visit("a", "meera", "11:30", {
      state: "offered",
      offers: [{ doctor_id: "kiran", time: "12:00" }],
      offered_at: "2026-12-22T04:00:00Z",
      reason: "Dr. Meera is in theatre until 2:00 pm",
      name: "Pooja Hegde",
    });
    const other = visit("b", "meera", "12:30");
    const d = {
      free: [],
      slots: [],
      hours: [],
      log: [],
      numbers: [],
      cover: null,
      rules: null,
      date: "2026-12-22",
      status: [
        status("main", "clinic", "open"),
        status("kiran", "doctor", "available"),
        status("meera", "doctor", "in_theatre", { until: "14:00" }),
      ],
      visits: [held, other],
    };
    const noon = (at: string) =>
      freeSlots(d, other, new Date(at)).some((s) => s.doctor_id === "kiran" && s.time === "12:00");
    expect(noon("2026-12-22T04:29:00Z")).toBe(false);
    expect(noon("2026-12-22T04:31:00Z")).toBe(true);
    const text = offerMessage(d, held);
    expect(text).toContain("Hello Pooja.");
    expect(text).toContain("please don’t travel for your 11:30 am visit yet");
    expect(text).toContain("1: 12:00 pm with kiran");
    expect(text).toContain(SIGNS.en.then);
    expect(text).toContain("If yes, reply 9.");
    const hindi = offerMessage(d, held, "hi");
    expect(hindi).toContain("नमस्ते Pooja। आज सुबह 11:30 बजे");
    expect(hindi).toContain("1: दोपहर 12:00 बजे, kiran");
    expect(hindi).toContain(SIGNS.hi.then);
  });
  it("puts a mother who can't be moved first, and gives her time away only once a doctor has it", () => {
    const list = [
      { visit: visit("a", "k", "10:00") },
      { visit: visit("b", "k", "12:00", { see_today: "36 weeks or more" }) },
    ];
    expect(urgentFirst(list).map((x) => x.visit.id)).toEqual(["b", "a"]);
    const asked = visit("x", "k", "13:00", { state: "asked" });
    const d = day({ visits: [asked, visit("c", "k", "12:00")] });
    expect(problems(d)).toEqual([]);
    expect(mayArrive(d).map((v) => v.id)).toEqual(["x"]);
    expect(freeSlots(d, d.visits[1]!).map((s) => s.doctor_id + s.time)).toContain("k13:00");
  });
  it("knows when no doctor is free, so a mother is sent to the backup instead of waiting", () => {
    expect(doctorFree(day())).toBe(true);
    const busy = day().status.map((x) => (x.id === "k" ? { ...x, state: "on_leave" } : x));
    expect(doctorFree(day({ status: busy }))).toBe(false);
    const shut = day().status.map((x) => (x.id === "main" ? { ...x, state: "closed" } : x));
    expect(doctorFree(day({ status: shut }))).toBe(false);
  });
  it("lists the days a visit can move to, without Sundays, and none when a doctor must decide", () => {
    expect(laterDays("2026-12-25", "2026-12-28")).toEqual(["2026-12-26", "2026-12-28"]);
    expect(laterDays("2026-12-25", null)).toEqual([]);
  });
});

describe("a mother with no record, and the number Neha calls", () => {
  it("labels an imported mother with no record Not registered, and never one who has the app", () => {
    expect(dayTag(visit("import-abc-5", "doc-kiran", "14:00", { phone_only: true }))).toBe(
      "Not registered",
    );
    expect(dayTag(visit("day-rehana", "doc-meera", "12:30", { phone_only: true }))).toBe(
      "No smartphone",
    );
    expect(dayTag(visit("day-pooja", "doc-meera", "12:00"))).toBeUndefined();
    expect(
      dayTag(visit("sunita", "doc-latha", "10:00", { patient_id: "sunita", phone_only: true })),
    ).toBe("No smartphone");
    expect(dayTag(visit("ritu", "doc-meera", "11:30", { patient_id: "ritu" }))).toBeUndefined();
  });
  it("gives the number only when one was saved", () => {
    expect(callNumber(visit("kamala", "doc-kiran", "14:00", { phone: "90000 00004" }))).toBe(
      "Her number: 90000 00004.",
    );
    expect(callNumber(visit("ritu", "doc-meera", "11:30"))).toBe("");
    expect(callNumber(visit("ritu", "doc-meera", "11:30", { phone: "  " }))).toBe("");
  });
});
