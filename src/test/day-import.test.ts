import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { Day } from "@/domain/care-foundation";
import {
  addCount,
  checkRows,
  needsPick,
  preview,
  toCheck,
  toSave,
  normalName,
  normalPhone,
  parseDate,
  parseTime,
  pickQuestion,
  candidateLabel,
  recordName,
  SAME_SLOT,
  readCsv,
  readXlsx,
  saveLabel,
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
  it("refuses the same mother twice in one sheet: same name and same phone", () => {
    const out = checkRows(day, [row(), row({ line: 3, name: " anita  rao", time: "11:00" })]).rows;
    expect(out[0]?.problem).toBeUndefined();
    expect(out[1]?.problem).toBe("She is twice in this sheet");
  });
  it("lets two mothers share one phone: a different name is not twice", () => {
    const out = checkRows(day, [row(), row({ line: 3, name: "Sunita Rao", time: "11:00" })]).rows;
    expect(out.map((r) => r.problem)).toEqual([undefined, undefined]);
  });
  it("refuses a second row with the same doctor and time, naming the first line", () => {
    const out = checkRows(day, [
      row({ line: 4, name: "Anita Rao" }),
      row({ line: 5, name: "Sunita Das", phone: "98450 00009" }),
      row({ line: 6, name: "Leela Nair", phone: "98450 00010", doctor: "Dr. Latha Menon" }),
    ]).rows;
    expect(out.map((r) => r.problem)).toEqual([undefined, SAME_SLOT(4), undefined]);
    expect(SAME_SLOT(4)).toBe("Same doctor and time as line 4");
  });
  it("doesn't let a refused row hold a time", () => {
    const out = checkRows(day, [
      row({ line: 2, name: "" }),
      row({ line: 3, name: "Sunita Das" }),
    ]).rows;
    expect(out[1]?.problem).toBeUndefined();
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

describe("the preview: what Neha sees before anything is saved", () => {
  const batch = "0f8b6a52-3c1e-4f7a-9d2b-5e6f7a8b9c0d";
  const checked = checkRows(day, [
    row({ line: 2, name: "Kamala Shetty", phone: "1" }),
    row({ line: 3, name: "Ritu Sharma", phone: "2", time: "11:30" }),
    row({ line: 4, name: "Pooja Hegde", phone: "3", time: "13:30" }),
    row({ line: 5, name: "Farah Khan", phone: "4", time: "09:00" }),
    row({ line: 6, name: "Usha Kamat", phone: "5", time: "8:30" }),
    row({ line: 7, name: "Grace D’Souza", phone: "6", time: "15:30" }),
  ]).rows;
  const sent = toCheck(batch, checked);
  const server = [
    { key: `${batch}:2`, group: "new" as const, patient_id: null },
    { key: `${batch}:3`, group: "same" as const, patient_id: "ritu" },
    {
      key: `${batch}:4`,
      group: "different" as const,
      visit: { id: "day-pooja", doctor_id: "doc-meera", time: "12:00" },
    },
    {
      key: `${batch}:5`,
      group: "pick" as const,
      candidates: [
        {
          who: "p:farah",
          patient_id: "farah",
          name: "Farah Khan",
          place: { group: "new" as const },
        },
        {
          who: "p:farah2",
          patient_id: "farah2",
          name: "Farah Khan",
          place: { group: "new" as const },
        },
      ],
    },
    {
      key: `${batch}:7`,
      group: "different" as const,
      locked: "She is here already",
      visit: { id: "day-grace", doctor_id: "doc-meera", time: "10:30" },
    },
  ];
  const rows = preview(batch, checked, server);
  it("sends only rows the page could read, keyed by file and line", () => {
    expect(sent.map((r) => r.key)).toEqual([2, 3, 4, 5, 7].map((n) => `${batch}:${n}`));
    expect(sent[0]).toEqual({
      key: `${batch}:2`,
      time: "10:00",
      name: "Kamala Shetty",
      phone: "1",
      kind: "Routine visit",
      doctor_id: "doc-meera",
    });
  });
  it("puts the page's own refusals in Can't add, with the reason", () => {
    const usha = rows.find((r) => r.row.line === 6);
    expect(usha).toMatchObject({
      group: "cannot",
      reason: "Time must be between 9:00 and 4:30, on the hour or half hour",
    });
  });
  it("counts what the button will add: new, picked, and ticked", () => {
    expect(addCount(rows, {}, new Set())).toBe(1);
    expect(addCount(rows, { [`${batch}:5`]: "p:farah" }, new Set())).toBe(2);
    expect(addCount(rows, { [`${batch}:5`]: "new" }, new Set([`${batch}:4`]))).toBe(3);
  });
  it("never counts a ticked row that is locked", () =>
    expect(addCount(rows, {}, new Set([`${batch}:7`]))).toBe(1));
  it("names adds and changes on the button", () => {
    expect(saveLabel(rows, {}, new Set())).toBe("Add 1 visit");
    expect(saveLabel(rows, { [`${batch}:5`]: "new" }, new Set([`${batch}:4`]))).toBe(
      "Add 2 visits, change 1",
    );
    const onlyChange = rows.filter((r) => r.group === "different");
    expect(saveLabel(onlyChange, {}, new Set([`${batch}:4`]))).toBe("Change 1 visit");
  });
  it("knows when a pick is still missing", () => {
    expect(needsPick(rows, {})).toBe(true);
    expect(needsPick(rows, { [`${batch}:5`]: "p:farah2" })).toBe(false);
  });
  it("saves new rows, picked rows with the pick, and ticked rows with change", () => {
    const out = toSave(rows, { [`${batch}:5`]: "p:farah2" }, new Set([`${batch}:4`]));
    expect(out.map((r) => [r.key.split(":")[1], r.who, r.change])).toEqual([
      ["2", undefined, undefined],
      ["4", undefined, true],
      ["5", "p:farah2", undefined],
    ]);
  });
});

describe("readXlsx: an Excel sheet reads the same as the CSV template", () => {
  const template = {
    ...day,
    status: [...day.status, { ...day.status[0]!, id: "doc-kiran", name: "Dr. Kiran Shetty" }],
  } as Day;
  const pick = (c: {
    row: SheetRow;
    time?: string | undefined;
    doctor_id?: string | undefined;
    problem?: string | undefined;
  }) => [c.row.name, normalPhone(c.row.phone), c.row.kind, c.time, c.doctor_id, c.problem];
  it("gives the same mothers, times, doctors and problems", async () => {
    const xlsx = await readXlsx(readFileSync("src/test/fixtures/visits.xlsx"));
    const csv = readCsv(readFileSync("public/visit-sheet-template.csv", "utf8"));
    const a = toRows(xlsx);
    expect(a.missing).toEqual([]);
    expect(checkRows(template, a.rows).rows.map(pick)).toEqual(
      checkRows(template, toRows(csv).rows).rows.map(pick),
    );
    expect(checkRows(template, a.rows).rows[0]?.time).toBe("09:00");
  });
});

describe("a pick: Neha decides who she is, and sees what her pick will do", () => {
  const batch = "0f8b6a52-3c1e-4f7a-9d2b-5e6f7a8b9c0d";
  const checked = checkRows(day, [
    row({ line: 2, name: "R. Sharma", phone: "90000 00002", time: "13:30" }),
    row({ line: 3, name: "Farah Khan", phone: "", time: "09:30" }),
  ]).rows;
  const ritu = {
    who: "p:ritu",
    patient_id: "ritu",
    name: "Ritu Sharma",
    why: "phone" as const,
    place: {
      group: "different" as const,
      visit: { id: "day-ritu", doctor_id: "doc-meera", time: "11:30" },
    },
  };
  const server = [
    {
      key: `${batch}:2`,
      group: "pick" as const,
      candidates: [ritu],
      if_new: { group: "new" as const },
    },
    {
      key: `${batch}:3`,
      group: "pick" as const,
      candidates: [
        {
          who: "p:farah",
          patient_id: "farah",
          name: "Farah Khan",
          why: "name" as const,
          place: {
            group: "same" as const,
            visit: { id: "day-farah", doctor_id: "doc-meera", time: "09:30" },
          },
        },
        {
          who: "v:day-x",
          patient_id: null,
          name: "Farah Khan",
          why: "both" as const,
          place: { group: "cannot" as const, reason: "That time is taken" },
        },
      ],
      if_new: { group: "cannot" as const, reason: "That time is taken" },
    },
  ];
  const rows = preview(batch, checked, server);
  const [r2, r3] = rows as [(typeof rows)[0], (typeof rows)[0]];
  it("asks about one mother without saying two", () => {
    expect(pickQuestion(r2)).toBe("R. Sharma could be a mother already on record. Pick one.");
    expect(pickQuestion(r3)).toBe("Two mothers could be Farah Khan. Pick one.");
  });
  it("says why each mother is offered", () => {
    expect(candidateLabel(ritu)).toBe("Ritu Sharma, registered · same phone, different name");
    expect(candidateLabel(r3.candidates![0]!)).toBe(
      "Farah Khan, registered · same name, different phone",
    );
    expect(candidateLabel(r3.candidates![1]!)).toBe("Farah Khan, on today’s board");
  });
  it("shows the name on record when it differs from the sheet", () => {
    expect(recordName(r2, {})).toBeUndefined();
    expect(recordName(r2, { [r2.key]: "p:ritu" })).toBe("Ritu Sharma");
    expect(recordName(r2, { [r2.key]: "new" })).toBeUndefined();
    expect(
      recordName({ ...r2, group: "same", name: "Ritu  Sharma ", candidates: undefined }, {}),
    ).toBe("Ritu  Sharma");
    expect(
      recordName({ ...r3, group: "same", name: "Farah Khan", candidates: undefined }, {}),
    ).toBeUndefined();
  });
  it("changes her other visit today only when the same tick is ticked", () => {
    const picked = { [r2.key]: "p:ritu" };
    expect(toSave(rows, picked, new Set())).toEqual([]);
    expect(saveLabel(rows, picked, new Set())).toBe("Add 0 visits");
    const out = toSave(rows, picked, new Set([r2.key]));
    expect(out.map((r) => [r.key, r.who, r.change])).toEqual([[r2.key, "p:ritu", true]]);
    expect(saveLabel(rows, picked, new Set([r2.key]))).toBe("Change 1 visit");
  });
  it("adds her as new when Neha says she is new", () => {
    expect(toSave(rows, { [r2.key]: "new" }, new Set()).map((r) => r.who)).toEqual(["new"]);
    expect(saveLabel(rows, { [r2.key]: "new" }, new Set())).toBe("Add 1 visit");
  });
  it("sends nothing for a pick that is already on the board or can't be added", () => {
    expect(toSave(rows, { [r3.key]: "p:farah" }, new Set([r3.key]))).toEqual([]);
    expect(toSave(rows, { [r3.key]: "v:day-x" }, new Set())).toEqual([]);
    expect(toSave(rows, { [r3.key]: "new" }, new Set())).toEqual([]);
  });
});
