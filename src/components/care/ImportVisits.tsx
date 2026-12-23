import { useState, type ChangeEvent } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { clock } from "@/domain/ops";
import {
  addCount,
  candidateLabel,
  checkRows,
  needsPick,
  pickQuestion,
  placeOf,
  preview,
  recordName,
  readCsv,
  readXlsx,
  saveLabel,
  toCheck,
  toParts,
  toRows,
  toSave,
  type Place,
  type PreviewRow,
  type ServerRow,
} from "@/domain/day-import";
import { useStory } from "@/lib/story";
import { useCare, SAVE_ERROR } from "./space";
import { Pill } from "./bits";

/*
 * Requirement: the day's visit list comes from the hospital's sheet, so no visit is typed twice.
 * Nothing is saved until Neha presses the one button. A visit missing from the sheet is never touched.
 */
const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const readFile = <T extends "text" | "bytes">(file: File, as: T) =>
  new Promise<T extends "text" ? string : ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as T extends "text" ? string : ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    if (as === "text") reader.readAsText(file);
    else reader.readAsArrayBuffer(file);
  });
const isExcel = (file: File) => /\.xlsx$/i.test(file.name);
/** The sheet's cells, from a CSV or an Excel file. */
const cellsOf = async (file: File) =>
  isExcel(file) ? readXlsx(await readFile(file, "bytes")) : readCsv(await readFile(file, "text"));
/** One id per file, so the same row sent twice is the same row. */
const newBatch = () => {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};

type Stage =
  | { kind: "pick-file" }
  | { kind: "stopped"; message: string }
  | { kind: "preview"; batch: string; rows: PreviewRow[] }
  | { kind: "done"; message: string };

export function ImportVisits() {
  const { space, change } = useCare();
  const guided = useStory() !== null;
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<Stage>({ kind: "pick-file" });
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [ticks, setTicks] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  // The story's numbers stay the same: no import while it runs.
  if (space.role !== "coordinator" || guided) return null;
  const day = space.day;
  const doctor = (id: string) => day.status.find((s) => s.id === id)?.name ?? "";

  const reset = () => {
    setStage({ kind: "pick-file" });
    setPicks({});
    setTicks(new Set());
    setProblem("");
  };
  /** Each part once more on failure. The keys make a resent row harmless. */
  const send = async <T,>(parts: T[][], run: (part: T[]) => Promise<void>) => {
    for (const part of parts) {
      try {
        await run(part);
      } catch {
        await run(part);
      }
    }
  };

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setProblem("");
    let cells;
    try {
      cells = await cellsOf(file);
    } catch {
      return setStage({
        kind: "stopped",
        message: "This file can’t be read. Save it as CSV or Excel (.xlsx) and try again.",
      });
    }
    const { rows, missing } = toRows(cells);
    if (missing.length)
      return setStage({
        kind: "stopped",
        message: `The sheet needs these columns: ${missing.join(", ")}.`,
      });
    if (!rows.length) return setStage({ kind: "stopped", message: "The sheet has no visits." });
    const checked = checkRows(day, rows);
    if (checked.wrongDate)
      return setStage({
        kind: "stopped",
        message: `This sheet is for ${shortDate(checked.wrongDate)}. Today is ${shortDate(day.date)}. Nothing was added.`,
      });
    const batch = newBatch();
    const found: ServerRow[] = [];
    setBusy(true);
    try {
      await send(toParts(toCheck(batch, checked.rows)), async (part) => {
        const out = await change({ action: "day_import_check", rows: part });
        found.push(...(out.import?.rows ?? []));
      });
      setStage({ kind: "preview", batch, rows: preview(batch, checked.rows, found) });
    } catch {
      setProblem(SAVE_ERROR);
    } finally {
      setBusy(false);
    }
  };

  const save = async (rows: PreviewRow[]) => {
    const total = { added: 0, changed: 0, refused: 0 };
    setBusy(true);
    setProblem("");
    try {
      await send(toParts(toSave(rows, picks, ticks)), async (part) => {
        const out = await change({ action: "day_import", rows: part });
        total.added += out.imported?.added ?? 0;
        total.changed += out.imported?.changed ?? 0;
        total.refused += out.imported?.refused ?? 0;
      });
      const same = rows.filter((r) => r.group === "same").length;
      setStage({
        kind: "done",
        message: [
          `Added ${plural(total.added, "visit")}.`,
          total.changed ? `Changed ${total.changed}.` : "",
          same ? `${same} ${same === 1 ? "was" : "were"} already on the board.` : "",
          total.refused
            ? `${plural(total.refused, "visit")} could not be added: the time was taken meanwhile.`
            : "",
        ]
          .filter(Boolean)
          .join(" "),
      });
    } catch {
      // Sending again is safe: rows already saved are skipped by their key.
      setProblem(`${SAVE_ERROR} Visits already added won’t be added twice.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className="care-button care-button-quiet"
        onClick={() => {
          reset();
          setOpen(true);
        }}
      >
        Import today’s visits
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-[calc(100%-2rem)] overflow-y-auto rounded-2xl sm:max-w-2xl">
          <DialogTitle>Import today’s visits</DialogTitle>
          <DialogDescription>
            Nothing is added until you press the button. Visits that aren’t in the sheet stay as
            they are.
          </DialogDescription>
          {stage.kind === "pick-file" && (
            <div className="grid gap-2">
              <label htmlFor="visit-sheet" className="font-semibold">
                Visit sheet (CSV or Excel)
              </label>
              <input
                id="visit-sheet"
                type="file"
                accept=".csv,text/csv,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                disabled={busy}
                onChange={onFile}
                className="text-base"
              />
              <p className="text-muted-foreground">
                Columns: Time, Mother, Phone, Visit type, Doctor.{" "}
                <a href="/visit-sheet-template.csv" download className="underline">
                  Get the template
                </a>
              </p>
              {busy && <p>Checking the sheet…</p>}
            </div>
          )}
          {stage.kind === "stopped" && (
            <div className="grid gap-3">
              <p role="alert" className="text-lg font-semibold">
                {stage.message}
              </p>
              <button type="button" className="care-button care-button-quiet" onClick={reset}>
                Choose another file
              </button>
            </div>
          )}
          {stage.kind === "preview" && (
            <Preview
              rows={stage.rows}
              picks={picks}
              ticks={ticks}
              doctor={doctor}
              busy={busy}
              onPick={(key, who) => setPicks((p) => ({ ...p, [key]: who }))}
              onTick={(key, on) =>
                setTicks((t) => {
                  const next = new Set(t);
                  if (on) next.add(key);
                  else next.delete(key);
                  return next;
                })
              }
              onSave={() => save(stage.rows)}
            />
          )}
          {stage.kind === "done" && (
            <p role="status" className="text-lg font-semibold">
              {stage.message}
            </p>
          )}
          {problem && (
            <p role="alert" className="font-semibold text-destructive">
              {problem}
            </p>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function Preview({
  rows,
  picks,
  ticks,
  doctor,
  busy,
  onPick,
  onTick,
  onSave,
}: {
  rows: PreviewRow[];
  picks: Record<string, string>;
  ticks: Set<string>;
  doctor: (id: string) => string;
  busy: boolean;
  onPick: (key: string, who: string) => void;
  onTick: (key: string, on: boolean) => void;
  onSave: () => void;
}) {
  const fresh = rows.filter((r) => r.group === "pick" || r.group === "new");
  const groups = [
    {
      title: "New",
      list: [...fresh.filter((r) => r.group === "pick"), ...fresh.filter((r) => r.group === "new")],
    },
    { title: "Time or doctor is different", list: rows.filter((r) => r.group === "different") },
    { title: "Already on the board", list: rows.filter((r) => r.group === "same") },
    { title: "Can’t add", list: rows.filter((r) => r.group === "cannot") },
  ];
  const n = addCount(rows, picks, ticks);
  const when = (r: PreviewRow) =>
    r.send ? `${clock(r.send.time)}, ${doctor(r.send.doctor_id)}` : "";
  /** Old and new times, and the one tick that changes her visit. */
  const difference = (r: PreviewRow, place: Place, name: string) =>
    place.visit &&
    r.send && (
      <div className="mt-1 grid gap-1">
        <p>{`Now ${clock(place.visit.time)}, ${doctor(place.visit.doctor_id)}`}</p>
        <p>{`Sheet ${when(r)}`}</p>
        {place.locked ? (
          <p className="text-muted-foreground">{place.locked}</p>
        ) : (
          <>
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                checked={ticks.has(r.key)}
                onChange={(e) => onTick(r.key, e.target.checked)}
              />
              {`Change ${name}’s visit to ${clock(r.send.time)}`}
            </label>
            <p className="text-muted-foreground">Tick only if she has agreed to the new time.</p>
          </>
        )}
      </div>
    );
  /** After a pick: what saving will do for the mother Neha chose. */
  const picked = (r: PreviewRow) => {
    const place = placeOf(r, picks);
    if (!place) return null;
    const name = r.candidates?.find((c) => c.who === picks[r.key])?.name ?? r.row.name;
    if (place.group === "different") return difference(r, place, name);
    if (place.group === "same" && place.visit)
      return <p className="mt-1">{`Already on the board at ${clock(place.visit.time)}.`}</p>;
    if (place.group === "cannot") return <p className="mt-1">{`Can’t add: ${place.reason}`}</p>;
    return null;
  };
  return (
    <div className="grid gap-5">
      {groups.map(({ title, list }) => (
        <section key={title} aria-label={title}>
          <h3 className="text-xl">{`${title} · ${list.length}`}</h3>
          {list.length === 0 ? (
            <p className="mt-1 text-muted-foreground">None.</p>
          ) : (
            <ul className="mt-2 grid gap-2">
              {list.map((r) => (
                <li key={r.key} className="rounded-xl bg-muted p-3">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{r.row.name || `Line ${r.row.line}`}</span>
                    {r.send && r.group !== "different" && <span>{when(r)}</span>}
                    {r.group === "new" && !r.patient_id && <Pill tone="quiet">Not registered</Pill>}
                  </p>
                  {recordName(r, picks) && (
                    <p className="text-muted-foreground">{`On record as ${recordName(r, picks)}`}</p>
                  )}
                  {r.group === "cannot" && (
                    <p className="mt-1">
                      Line {r.row.line}: {r.reason}
                    </p>
                  )}
                  {r.group === "pick" && (
                    <fieldset className="mt-2 grid gap-1">
                      <legend>{pickQuestion(r)}</legend>
                      {[
                        ...(r.candidates ?? []).map((c) => ({
                          who: c.who,
                          label: candidateLabel(c),
                        })),
                        { who: "new", label: "None of these, she is new" },
                      ].map((o) => (
                        <label key={o.who} className="flex min-h-11 items-center gap-2">
                          <input
                            type="radio"
                            name={`pick-${r.key}`}
                            checked={picks[r.key] === o.who}
                            onChange={() => onPick(r.key, o.who)}
                          />
                          {o.label}
                        </label>
                      ))}
                    </fieldset>
                  )}
                  {r.group === "pick" && picked(r)}
                  {r.group === "different" && difference(r, r as Place, r.row.name)}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
      <button
        type="button"
        className="care-button care-button-primary"
        disabled={busy || n === 0 || needsPick(rows, picks)}
        onClick={onSave}
      >
        {saveLabel(rows, picks, ticks)}
      </button>
    </div>
  );
}
