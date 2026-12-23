import { describe, expect, it } from "vitest";
import type { Day } from "@/domain/care-foundation";
import {
  checkRows,
  normalName,
  normalPhone,
  parseDate,
  parseTime,
  readCsv,
  toParts,
  toRows,
  type SheetRow,
} from "@/domain/day-import";

const doctor = (id: string, name: string, state: string) => ({
  id,
  kind: "doctor" as const,
  name,
  staff_id: null,
  place_id: "clinic-main",
  state,
  from: null,
  until: null,
  theatre_id: null,
  note: "",
  updated_by: null,
  updated_at: null,
});
const day = {
  date: "2026-12-23",
  status: [
    doctor("doc-meera", "Dr. Meera Iyer", "available"),
    doctor("doc-latha", "Dr. Latha Menon", "on_leave"),
  ],
  visits: [],
} as unknown as Day;
const row = (more: Partial<SheetRow> = {}): SheetRow => ({
  line: 2,
  time: "10:00",
  name: "Anita Rao",
  phone: "98450 00001",
  kind: "Routine visit",
  doctor: "Dr. Meera Iyer",
  ...more,
});

describe("parseTime: the same half hours as the rest of the day", () => {
  it.each([
    ["9:30", "09:30"],
    ["9:30 AM", "09:30"],
    ["09:30", "09:30"],
    ["9.30 am", "09:30"],
    ["4:30 pm", "16:30"],
    ["16:30", "16:30"],
    ["12:00 PM", "12:00"],
  ])("reads %s as %s", (text, want) => expect(parseTime(text)).toBe(want));
  it("reads an Excel time cell as a fraction of a day", () =>
    expect(parseTime(0.3958333333)).toBe("09:30"));
  it("reads an Excel time cell given as a date", () =>
    expect(parseTime(new Date(Date.UTC(1899, 11, 30, 14, 0)))).toBe("14:00"));
  it.each(["8:30", "4:45 PM", "17:00", "5:00 pm", "13:15", "abc", "", "25:00", "9:30 XM"])(
    "refuses %s",
    (text) => expect(parseTime(text)).toBeUndefined(),
  );
});

describe("parseDate", () => {
  it.each([
    ["2026-12-23", "2026-12-23"],
    ["23/12/2026", "2026-12-23"],
    ["23-12-2026", "2026-12-23"],
    ["3/1/2027", "2027-01-03"],
  ])("reads %s", (text, want) => expect(parseDate(text)).toBe(want));
  it("reads an Excel date cell", () =>
    expect(parseDate(new Date(Date.UTC(2026, 11, 23)))).toBe("2026-12-23"));
  it("returns undefined for something that is not a date", () =>
    expect(parseDate("tomorrow")).toBeUndefined());
});

describe("readCsv", () => {
  it("keeps a quoted name with a comma as one cell", () =>
    expect(readCsv('Time,Mother\n10:00,"D\'Souza, Grace"\n')).toEqual([
      ["Time", "Mother"],
      ["10:00", "D'Souza, Grace"],
    ]));
  it("drops the byte-order mark Excel adds and Windows line ends", () =>
    expect(readCsv("\uFEFFTime,Mother\r\n9:30,Anita\r\n")).toEqual([
      ["Time", "Mother"],
      ["9:30", "Anita"],
    ]));
  it("reads doubled quotes and skips empty lines", () =>
    expect(readCsv('a,b\n\n"say ""hi""",x\n')).toEqual([
      ["a", "b"],
      ['say "hi"', "x"],
    ]));
});

describe("toRows", () => {
  it("finds the columns whatever their case, spacing or order", () => {
    const { rows, missing } = toRows([
      ["Doctor", "  time ", "MOTHER", "Phone", "Visit type"],
      ["Dr. Meera Iyer", "9:30", "Anita Rao", "98450 00001", "Routine visit"],
    ]);
    expect(missing).toEqual([]);
    expect(rows).toEqual([
      {
        line: 2,
        time: "9:30",
        name: "Anita Rao",
        phone: "98450 00001",
        kind: "Routine visit",
        doctor: "Dr. Meera Iyer",
      },
    ]);
  });
  it("names the columns that are missing", () =>
    expect(toRows([["Time", "Mother", "Phone", "Visit type"]]).missing).toEqual(["Doctor"]));
  it("keeps an Excel time cell as it is, for parseTime", () =>
    expect(
      toRows([
        ["Time", "Mother", "Phone", "Visit type", "Doctor"],
        [0.375, "A", "1", "B", "C"],
      ]).rows[0]?.time,
    ).toBe(0.375));
  it("skips rows that are completely empty", () =>
    expect(
      toRows([
        ["Time", "Mother", "Phone", "Visit type", "Doctor"],
        ["", "", "", "", ""],
        [null, null, null, null, null],
      ]).rows,
    ).toEqual([]));
  it("reads a Date column when there is one", () =>
    expect(
      toRows([
        ["Date", "Time", "Mother", "Phone", "Visit type", "Doctor"],
        ["23/12/2026", "9:30", "A", "1", "B", "C"],
      ]).rows[0]?.date,
    ).toBe("23/12/2026"));
});

describe("normal forms used for matching", () => {
  it("keeps the last 10 digits of a phone", () => {
    expect(normalPhone("+91 98450-00001")).toBe("9845000001");
    expect(normalPhone("098450 00001")).toBe("9845000001");
    expect(normalPhone("")).toBe("");
  });
  it("ignores case, spacing and curly quotes in a name", () =>
    expect(normalName("  Grace   D’SOUZA ")).toBe("grace d'souza"));
});

describe("checkRows", () => {
  it("stops the whole sheet when a date is not today", () => {
    const out = checkRows(day, [row(), row({ line: 3, date: "24/12/2026" })]);
    expect(out.wrongDate).toBe("2026-12-24");
  });
  it("accepts rows dated today", () =>
    expect(checkRows(day, [row({ date: "2026-12-23" })]).wrongDate).toBeUndefined());
  it("finds the doctor by name, with or without Dr.", () => {
    const [a, b] = checkRows(day, [row(), row({ line: 3, doctor: "meera iyer", phone: "2" })]).rows;
    expect(a).toMatchObject({ time: "10:00", doctor_id: "doc-meera" });
    expect(a?.problem).toBeUndefined();
    expect(b?.doctor_id).toBe("doc-meera");
  });
  it("still takes a visit with a doctor on leave", () => {
    const [a] = checkRows(day, [row({ doctor: "Dr. Latha Menon" })]).rows;
    expect(a?.doctor_id).toBe("doc-latha");
    expect(a?.problem).toBeUndefined();
  });
  it("refuses an unknown doctor", () =>
    expect(checkRows(day, [row({ doctor: "Dr. Nobody" })]).rows[0]?.problem).toBe(
      "No doctor called Dr. Nobody today",
    ));
  it("refuses a time outside the clinic's half hours", () =>
    expect(checkRows(day, [row({ time: "8:00" })]).rows[0]?.problem).toBe(
      "Time must be between 9:00 and 4:30, on the hour or half hour",
    ));
  it("refuses a row with no mother's name", () =>
    expect(checkRows(day, [row({ name: "  " })]).rows[0]?.problem).toBe("No mother’s name"));
  it("refuses the same mother twice in one sheet, by phone", () => {
    const out = checkRows(day, [row(), row({ line: 3, name: "Anita R.", time: "11:00" })]).rows;
    expect(out[0]?.problem).toBeUndefined();
    expect(out[1]?.problem).toBe("She is twice in this sheet");
  });
  it("lets a corrected row through when her first row was refused", () => {
    const out = checkRows(day, [row({ time: "8:00" }), row({ line: 3, time: "10:00" })]).rows;
    expect(out[0]?.problem).toBe("Time must be between 9:00 and 4:30, on the hour or half hour");
    expect(out[1]?.problem).toBeUndefined();
  });
  it("refuses the same mother twice in one sheet, by name when no phone", () => {
    const out = checkRows(day, [
      row({ phone: "" }),
      row({ line: 3, phone: "", time: "11:00" }),
    ]).rows;
    expect(out[1]?.problem).toBe("She is twice in this sheet");
  });
});

describe("toParts: every request stays under the worker's limit", () => {
  it("splits 300 rows into parts below 7,000 characters and keeps every row", () => {
    const items = Array.from({ length: 300 }, (_, i) => ({
      key: `00000000-0000-4000-8000-000000000000:${i}`,
      time: "09:30",
      name: `Mother number ${i} with a fairly long name`,
      phone: "9845000001",
      kind: "Routine antenatal visit",
      doctor_id: "doc-meera",
    }));
    const parts = toParts(items);
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts)
      expect(JSON.stringify({ action: "day_import", rows: p }).length).toBeLessThan(7000);
    expect(parts.flat()).toEqual(items);
  });
  it("keeps a short list in one part", () => expect(toParts([{ a: 1 }])).toEqual([[{ a: 1 }]]));
});
