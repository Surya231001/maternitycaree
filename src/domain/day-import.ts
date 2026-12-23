import type { Day } from "./care-foundation";
import { HALF_HOURS } from "./ops";

/**
 * Reading the hospital's visit sheet for today. The page checks what it can alone;
 * matching mothers and saving happen in `cc_ops` (`day_import_check`, `day_import`), which checks again.
 */
export type Cell = string | number | Date | null | undefined;
export type SheetRow = {
  /** Line in the sheet, counting the header as 1, so Neha can find the row. */
  line: number;
  time: Cell;
  name: string;
  phone: string;
  kind: string;
  doctor: string;
  date?: Cell;
};
export type Checked = {
  row: SheetRow;
  time?: string | undefined;
  doctor_id?: string | undefined;
  problem?: string | undefined;
};

export const COLUMNS = ["Time", "Mother", "Phone", "Visit type", "Doctor"] as const;
export const BAD_TIME = "Time must be between 9:00 and 4:30, on the hour or half hour";
export const TWICE = "She is twice in this sheet";
export const NO_NAME = "No mother’s name";
export const noDoctor = (name: string) => `No doctor called ${name} today`;
/** Two rows can't both have one doctor at one time. The first keeps it. */
export const SAME_SLOT = (line: number) => `Same doctor and time as line ${line}`;

const pad = (n: number) => String(n).padStart(2, "0");
const inClinic = (h: number, m: number): string | undefined => {
  const t = `${pad(h)}:${pad(m)}`;
  return HALF_HOURS.includes(t) ? t : undefined;
};

/** `HH:MM` when the value is one of the clinic's half hours, else undefined. */
export const parseTime = (value: Cell): string | undefined => {
  if (value instanceof Date)
    return Number.isNaN(value.getTime())
      ? undefined
      : inClinic(value.getUTCHours(), value.getUTCMinutes());
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value < 0) return undefined;
    const minutes = Math.round((value % 1) * 1440);
    return inClinic(Math.floor(minutes / 60), minutes % 60);
  }
  const m = /^(\d{1,2})[:.](\d{2})\s*(am|pm|a\.m\.|p\.m\.)?$/.exec(
    String(value ?? "")
      .trim()
      .toLowerCase(),
  );
  if (!m) return undefined;
  let h = Number(m[1]);
  const min = Number(m[2]);
  if (m[3]) {
    if (h < 1 || h > 12) return undefined;
    if (m[3].startsWith("p") && h < 12) h += 12;
    if (m[3].startsWith("a") && h === 12) h = 0;
  }
  return inClinic(h, min);
};

const isoDate = (y: number, mo: number, d: number): string | undefined => {
  const at = new Date(Date.UTC(y, mo - 1, d));
  return at.getUTCFullYear() === y && at.getUTCMonth() === mo - 1 && at.getUTCDate() === d
    ? at.toISOString().slice(0, 10)
    : undefined;
};
/** `YYYY-MM-DD` from an ISO date, an Indian day/month/year, or an Excel date cell. */
export const parseDate = (value: Cell): string | undefined => {
  if (value instanceof Date)
    return Number.isNaN(value.getTime()) ? undefined : value.toISOString().slice(0, 10);
  if (typeof value === "number")
    return value > 0
      ? new Date(Date.UTC(1899, 11, 30) + Math.floor(value) * 86_400_000).toISOString().slice(0, 10)
      : undefined;
  const text = String(value ?? "").trim();
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  if (iso) return isoDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(text);
  return dmy ? isoDate(Number(dmy[3]), Number(dmy[2]), Number(dmy[1])) : undefined;
};

/** CSV as saved by Excel or Google Sheets: quoted cells may hold commas, quotes and line breaks. */
export const readCsv = (text: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  const endRow = () => {
    row.push(cell);
    if (row.some((c) => c.trim() !== "")) rows.push(row);
    row = [];
    cell = "";
  };
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") endRow();
    else if (ch !== "\r") cell += ch;
  }
  if (cell !== "" || row.length) endRow();
  return rows;
};

const header = (cell: Cell) =>
  String(cell ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
const textOf = (cell: Cell) => (cell instanceof Date ? "" : String(cell ?? "").trim());
const raw = (cell: Cell): Cell => (typeof cell === "string" ? cell.trim() : cell);

/** Rows from the cells of a sheet whose first row names the columns. */
export const toRows = (cells: Cell[][]): { rows: SheetRow[]; missing: string[] } => {
  const head = (cells[0] ?? []).map(header);
  const at = (name: string) => head.indexOf(name.toLowerCase());
  const missing = COLUMNS.filter((c) => at(c) < 0);
  if (missing.length) return { rows: [], missing: [...missing] };
  const dateAt = at("date");
  const rows = cells.slice(1).flatMap((cs, i): SheetRow[] => {
    if (cs.every((c) => textOf(c) === "" && !(c instanceof Date))) return [];
    const r: SheetRow = {
      line: i + 2,
      time: raw(cs[at("Time")]),
      name: textOf(cs[at("Mother")]),
      phone: textOf(cs[at("Phone")]),
      kind: textOf(cs[at("Visit type")]),
      doctor: textOf(cs[at("Doctor")]),
    };
    if (dateAt >= 0 && (cs[dateAt] instanceof Date || textOf(cs[dateAt]) !== ""))
      r.date = raw(cs[dateAt]);
    return [r];
  });
  return { rows, missing: [] };
};

/** The last 10 digits, so +91, a leading 0, spaces and dashes don't matter. */
export const normalPhone = (phone: string): string => phone.replace(/\D/g, "").slice(-10);
export const normalName = (name: string): string =>
  name.replace(/[’‘`]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
const doctorName = (name: string) => normalName(name).replace(/^dr\.?\s+/, "");

/** What the page can tell alone. A date that isn't today stops the whole sheet. */
export const checkRows = (day: Day, rows: SheetRow[]): { wrongDate?: string; rows: Checked[] } => {
  const dated = rows.find((r) => r.date !== undefined && parseDate(r.date) !== day.date);
  const doctors = day.status.filter((s) => s.kind === "doctor");
  const seen = new Set<string>();
  const slots = new Map<string, number>();
  const checked = rows.map((row): Checked => {
    const time = parseTime(row.time);
    const doctor_id = doctors.find((d) => doctorName(d.name) === doctorName(row.doctor))?.id;
    // Two mothers may share one phone: only the same name and the same phone is the same mother.
    const who = `${normalName(row.name)}|${normalPhone(row.phone)}`;
    const slot = `${doctor_id}|${time}`;
    const first = slots.get(slot);
    const problem = !row.name.trim()
      ? NO_NAME
      : !time
        ? BAD_TIME
        : !doctor_id
          ? noDoctor(row.doctor)
          : seen.has(who)
            ? TWICE
            : first !== undefined
              ? SAME_SLOT(first)
              : undefined;
    if (!problem) {
      seen.add(who);
      slots.set(slot, row.line);
    }
    return { row, time, doctor_id, problem };
  });
  return {
    ...(dated ? { wrongDate: parseDate(dated.date) ?? textOf(dated.date) } : {}),
    rows: checked,
  };
};

/** Parts small enough for one request each. The worker refuses bodies over 8,000 characters. */
export const toParts = <T>(items: T[], max = 7000): T[][] => {
  const budget = max - 300;
  const parts: T[][] = [];
  let part: T[] = [];
  let size = 0;
  for (const item of items) {
    const n = JSON.stringify(item).length + 1;
    if (part.length && size + n > budget) {
      parts.push(part);
      part = [];
      size = 0;
    }
    part.push(item);
    size += n;
  }
  if (part.length) parts.push(part);
  return parts;
};

/** What goes to the database for one row. `who` and `change` only when saving. */
export type ImportRow = {
  key: string;
  time: string;
  name: string;
  phone: string;
  kind: string;
  doctor_id: string;
  who?: string;
  change?: boolean;
};
export type Group = "new" | "same" | "different" | "pick" | "cannot";
/** What saving would do once she is known: add her, nothing (on the board already), change her visit, or refuse. */
export type Place = {
  group: Exclude<Group, "pick">;
  reason?: string | undefined;
  locked?: string | null | undefined;
  patient_id?: string | null | undefined;
  /** Her name on record, when she has one. */
  name?: string | null | undefined;
  visit?: { id: string; doctor_id: string; time: string } | undefined;
};
/** A mother the row could be. `why`: the same phone with another name, the same name with another phone, or both. */
export type Candidate = {
  who: string;
  patient_id: string | null;
  name: string;
  why?: "phone" | "name" | "both" | undefined;
  place?: Place | undefined;
};
export type ServerRow = Omit<Place, "group"> & {
  key: string;
  group: Group;
  candidates?: Candidate[] | undefined;
  /** What "None of these, she is new" would do. */
  if_new?: Place | undefined;
};
export type PreviewRow = ServerRow & { row: SheetRow; send?: ImportRow | undefined };

const keyOf = (batch: string, line: number) => `${batch}:${line}`;
/** The rows the page could read, ready for the database to match. */
export const toCheck = (batch: string, checked: Checked[]): ImportRow[] =>
  checked.flatMap((c) =>
    c.problem || !c.time || !c.doctor_id
      ? []
      : [
          {
            key: keyOf(batch, c.row.line),
            time: c.time,
            name: c.row.name.trim(),
            phone: c.row.phone,
            kind: c.row.kind,
            doctor_id: c.doctor_id,
          },
        ],
  );
/** Every row of the sheet, in sheet order, with where it goes. */
export const preview = (batch: string, checked: Checked[], server: ServerRow[]): PreviewRow[] => {
  const sent = new Map(toCheck(batch, checked).map((r) => [r.key, r]));
  const found = new Map(server.map((s) => [s.key, s]));
  return checked.map((c): PreviewRow => {
    const key = keyOf(batch, c.row.line);
    const s = found.get(key);
    if (c.problem || !s)
      return {
        key,
        group: "cannot",
        reason: c.problem ?? "Not checked. Please try again.",
        row: c.row,
      };
    return { ...s, row: c.row, send: sent.get(key) };
  });
};
/** Where a row goes now: its own group, or for a pick, what Neha's pick would do. Undefined until she picks. */
export const placeOf = (r: PreviewRow, picks: Record<string, string>): Place | undefined => {
  if (r.group !== "pick") return r as Place;
  const who = picks[r.key];
  if (!who) return undefined;
  if (who === "new") return r.if_new ?? { group: "new" };
  return r.candidates?.find((c) => c.who === who)?.place;
};
const changeable = (place: Place | undefined, key: string, ticks: Set<string>) =>
  place?.group === "different" && !place.locked && ticks.has(key);
/** Rows the main button saves: new, picked as new or as a mother without a visit, and ticked changes. */
export const toSave = (
  rows: PreviewRow[],
  picks: Record<string, string>,
  ticks: Set<string>,
): ImportRow[] =>
  rows.flatMap((r): ImportRow[] => {
    if (!r.send) return [];
    const place = placeOf(r, picks);
    const pick = r.group === "pick" ? { who: picks[r.key]! } : {};
    if (place?.group === "new") return [{ ...r.send, ...pick }];
    if (changeable(place, r.key, ticks)) return [{ ...r.send, ...pick, change: true }];
    return [];
  });
/** The question above the choices: one mother is not "two mothers". */
export const pickQuestion = (r: PreviewRow): string => {
  const n = r.candidates?.length ?? 0;
  return n <= 1
    ? `${r.row.name} could be a mother already on record. Pick one.`
    : `${n === 2 ? "Two" : n} mothers could be ${r.row.name}. Pick one.`;
};
export const candidateLabel = (c: Candidate): string =>
  `${c.name}, ${c.patient_id ? "registered" : "on today’s board"}${
    c.why === "phone"
      ? " · same phone, different name"
      : c.why === "name"
        ? " · same name, different phone"
        : ""
  }`;
/** The mother's name on record, when it isn't written the same way in the sheet. */
export const recordName = (r: PreviewRow, picks: Record<string, string>): string | undefined => {
  const name =
    r.group === "pick"
      ? r.candidates?.find((c) => c.who === picks[r.key])?.name
      : placeOf(r, picks)?.name;
  return name && name.trim() !== r.row.name.trim() ? name.trim() : undefined;
};
export const addCount = (rows: PreviewRow[], picks: Record<string, string>, ticks: Set<string>) =>
  toSave(rows, picks, ticks).length;
/** The main button: "Add 3 visits", "Add 3 visits, change 1", or "Change 1 visit". */
export const saveLabel = (
  rows: PreviewRow[],
  picks: Record<string, string>,
  ticks: Set<string>,
): string => {
  const out = toSave(rows, picks, ticks);
  const changes = out.filter((r) => r.change).length;
  const adds = out.length - changes;
  const visits = (n: number) => `${n} ${n === 1 ? "visit" : "visits"}`;
  if (!adds && changes) return `Change ${visits(changes)}`;
  return `Add ${visits(adds)}${changes ? `, change ${changes}` : ""}`;
};
/** A mother who could be two people must be picked before anything is saved. */
export const needsPick = (rows: PreviewRow[], picks: Record<string, string>) =>
  rows.some((r) => r.group === "pick" && !picks[r.key]);

/** The first sheet of an Excel file. The library loads only when someone picks an .xlsx file. */
export const readXlsx = async (input: Blob | ArrayBuffer | ArrayBufferView): Promise<Cell[][]> => {
  const { readSheet } = await import("read-excel-file/universal-single-thread");
  const data = await readSheet(input);
  return data.map((row) => row.map((c) => (typeof c === "boolean" ? String(c) : c)));
};
