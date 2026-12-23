import { useState } from "react";
import { field } from "@/domain/care-foundation";
import {
  allVisits,
  formatDay,
  istDate,
  upcomingVisits,
  visitDay,
  type CareRow,
} from "@/domain/care-view";
import { clock } from "@/domain/ops";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useCare } from "./space";

export type Pick = { doctor_id: string; date: string; time: string };
const choice = "care-button min-h-12 px-4";

/** Her own doctor, if one of today's doctors looks after her. */
export const useMyDoctor = () => {
  const { space: s } = useCare();
  const own = field(s.care_team.find((m) => field(m, "assignment_role") === "owner") ?? {}, "name");
  return s.day.status.find((d) => d.kind === "doctor" && d.name === own);
};
/** Saves a time she picked. A visit she had asked for becomes this one. */
export const useBook = () => {
  const { change } = useCare();
  return (pick: Pick, key: string, visit?: CareRow) =>
    visit
      ? change({ action: "change_visit", id: field(visit, "id"), ...pick })
      : change({ action: "book_visit", request_key: key, type: "routine visit", ...pick });
};
/** The last day she can choose without asking a doctor. A new, extra visit has no limit. */
export const lastDay = (visits: CareRow[], visit?: CareRow): string => {
  const open =
    visit ??
    visits.find(
      (v) =>
        !field(v, "child_id") && ["requested", "sent_to_scheduling"].includes(field(v, "status")),
    );
  return open ? field(open, "change_by") : "";
};

/** Doctor, day, time. Only times that are really free are shown, so what she picks is booked. */
export function BookVisit({
  visit,
  onClose,
  onDone,
}: {
  visit?: CareRow | undefined;
  onClose: () => void;
  onDone: (text: string) => void;
}) {
  const { space: s, saving } = useCare();
  const own = useMyDoctor();
  const book = useBook();
  const doctors = s.day.status.filter((d) => d.kind === "doctor");
  const [doctor, setDoctor] = useState(own?.id ?? doctors[0]?.id ?? "");
  const [picked, setPicked] = useState("");
  const [time, setTime] = useState("");
  const [failed, setFailed] = useState("");
  const [key] = useState(() => crypto.randomUUID());
  const last = lastDay(s.appointments, visit);
  const days = s.day.slots.filter((x) => x.doctor_id === doctor && (!last || x.date <= last));
  const day = days.find((x) => x.date === picked) ?? days[0];
  const booked = visit
    ? undefined
    : upcomingVisits(allVisits(s.appointments, s.day), s.today || istDate(new Date())).find(
        (v) => field(v, "status") === "confirmed" && !field(v, "child_id"),
      );
  const name = (id: string) => doctors.find((d) => d.id === id)?.name ?? "";
  const save = async () => {
    if (!day || !time) return;
    setFailed("");
    try {
      await book({ doctor_id: doctor, date: day.date, time }, key, visit);
      onDone(`Booked: ${formatDay(day.date)}, ${clock(time)} with ${name(doctor)}.`);
      onClose();
    } catch {
      setFailed("That time may be gone. Choose another one.");
    }
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-[calc(100%-2rem)] overflow-y-auto rounded-2xl sm:max-w-md">
        <DialogTitle>{visit ? "Change your visit" : "Book a visit"}</DialogTitle>
        <DialogDescription>
          {visit
            ? `Now: ${formatDay(visitDay(visit))}. Choose a new time.`
            : "Choose a doctor, a day and a time. It’s booked straight away."}
        </DialogDescription>
        {booked && (
          <p className="rounded-2xl bg-muted p-4">
            {booked["on_board"]
              ? "You already have a visit today. This one is extra. To move today’s, use Change or cancel on the Today page."
              : `You already have a visit on ${formatDay(visitDay(booked))}. This one is extra. To move that one, use Change time in Plan.`}
          </p>
        )}
        <fieldset className="min-w-0">
          <legend className="mb-2 font-semibold">Doctor</legend>
          <div className="grid gap-2">
            {doctors.map((d) => (
              <button
                key={d.id}
                type="button"
                aria-pressed={d.id === doctor}
                className={cn(
                  choice,
                  "justify-start",
                  d.id === doctor ? "care-button-primary" : "care-button-quiet",
                )}
                onClick={() => {
                  setDoctor(d.id);
                  setTime("");
                }}
              >
                {d.name}
                {d.id === own?.id && ", your doctor"}
              </button>
            ))}
          </div>
        </fieldset>
        {day ? (
          <>
            <fieldset className="min-w-0">
              <legend className="mb-2 font-semibold">Day</legend>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {days.map((x) => (
                  <button
                    key={x.date}
                    type="button"
                    aria-pressed={x === day}
                    className={cn(
                      choice,
                      "shrink-0",
                      x === day ? "care-button-primary" : "care-button-quiet",
                    )}
                    onClick={() => {
                      setPicked(x.date);
                      setTime("");
                    }}
                  >
                    {formatDay(x.date)}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset className="min-w-0">
              <legend className="mb-2 font-semibold">Free times</legend>
              <div className="grid grid-cols-3 gap-2">
                {day.times.map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={t === time}
                    className={cn(
                      choice,
                      "px-2",
                      t === time ? "care-button-primary" : "care-button-quiet",
                    )}
                    onClick={() => setTime(t)}
                  >
                    {clock(t)}
                  </button>
                ))}
              </div>
            </fieldset>
          </>
        ) : (
          <p className="rounded-2xl bg-muted p-4">
            {name(doctor)} has no free time before {formatDay(last)}. Choose another doctor, or ask
            your care team to call you.
          </p>
        )}
        {last && day && (
          <p className="text-muted-foreground">
            You need to be seen by {formatDay(last)}. For a later day, ask your care team.
          </p>
        )}
        {failed && (
          <p role="alert" className="text-destructive">
            {failed}
          </p>
        )}
        <button
          type="button"
          className="care-button care-button-primary min-h-14 text-lg"
          disabled={!time || saving}
          onClick={() => void save()}
        >
          {saving
            ? "Saving…"
            : time && day
              ? `Book ${formatDay(day.date)}, ${clock(time)}`
              : "Choose a time"}
        </button>
        <button type="button" className="care-button care-button-quiet" onClick={onClose}>
          Not now
        </button>
      </DialogContent>
    </Dialog>
  );
}

/** Her booked visits can be changed or cancelled by her. Today's visit has its own card. */
export const canChange = (v: CareRow, today: string) =>
  !field(v, "child_id") &&
  ["confirmed", "requested", "sent_to_scheduling"].includes(field(v, "status")) &&
  (field(v, "confirmed_for") ? istDate(field(v, "confirmed_for")) : visitDay(v)) > today;
