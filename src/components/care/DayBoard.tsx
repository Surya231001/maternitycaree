import { useState } from "react";
import { Phone } from "lucide-react";
import type { DayStatus, DayVisit } from "@/domain/care-foundation";
import {
  STATE_LABEL,
  STATES,
  clock,
  freeSlots,
  isGood,
  needsUntil,
  problems,
  stateText,
  suggestSlots,
  type Slot,
} from "@/domain/ops";
import { AT, useStory } from "@/lib/story";
import { cn } from "@/lib/utils";
import { useCare } from "./space";
import { EmptyNote, Pill, Section } from "./bits";
import { ActionDialog, type ActionSpec } from "./ActionDialog";

const TIMES = Array.from({ length: 17 }, (_, i) => {
  const value = `${String(9 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`;
  return { value, label: clock(value) };
});
const parse = (value: string): Slot => {
  const [doctor_id = "", time = ""] = value.split("|");
  return { doctor_id, time };
};

/** One form to change a doctor, theatre or clinic. Everyone on the team sees the change. */
export function useStatusChange() {
  const { change } = useCare();
  return (s: DayStatus, preset?: { state: string; until: string }): ActionSpec => ({
    title: s.name,
    description: "Everyone on the team sees this straight away.",
    submit: "Save",
    fields: [
      {
        name: "state",
        label: "Right now",
        type: "select",
        required: true,
        initial: preset?.state ?? s.state,
        options: STATES[s.kind].map((value) => ({ value, label: STATE_LABEL[value] ?? value })),
      },
      ...(s.kind === "clinic"
        ? []
        : [
            {
              name: "until",
              label: s.kind === "doctor" ? "Back at" : "Free at",
              type: "select" as const,
              required: needsUntil(preset?.state ?? ""),
              initial: preset?.until ?? s.until ?? "",
              options: TIMES,
            },
          ]),
    ],
    check: (v) =>
      needsUntil(v["state"] ?? "") && !v["until"] ? "Choose when the doctor is back." : undefined,
    run: (v) =>
      change({
        action: "day_status",
        id: s.id,
        state: v["state"] ?? s.state,
        ...(v["until"] ? { until: v["until"] } : {}),
      }),
  });
}

/** Clinics, doctors and theatres in one list. */
export function StatusList() {
  const { space: s } = useCare();
  const guided = useStory() !== null;
  const [spec, setSpec] = useState<ActionSpec | null>(null);
  const edit = useStatusChange();
  return (
    <>
      <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
        {s.day.status.map((x) => (
          <li
            key={x.id}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-2"
          >
            <div className="min-w-0">
              <p className="font-semibold">{x.name}</p>
              <p className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-2.5 shrink-0 rounded-full",
                    isGood(x.state) ? "bg-primary" : "bg-destructive",
                  )}
                />
                <span>
                  {stateText(x)}
                  {x.note && <span className="text-muted-foreground"> · {x.note}</span>}
                </span>
              </p>
            </div>
            {!guided && (
              <button
                className="min-h-11 px-2 font-semibold text-primary underline"
                aria-label={`Change ${x.name}`}
                onClick={() => setSpec(edit(x))}
              >
                Change
              </button>
            )}
          </li>
        ))}
      </ul>
      <ActionDialog spec={spec} onClose={() => setSpec(null)} />
    </>
  );
}

/** Visits that today's changes affect, each with the reason and one action. */
export function VisitsToSort() {
  const { space: s, change } = useCare();
  const guided = useStory() === AT.team;
  const [spec, setSpec] = useState<ActionSpec | null>(null);
  const day = s.day;
  const doctor = (id: string) => day.status.find((x) => x.id === id)?.name ?? "";
  const label = (o: Slot) => `${clock(o.time)} with ${doctor(o.doctor_id)}`;
  const list = problems(day);
  const waiting = day.visits.filter((v) => v.state === "offered");

  const choices = (v: DayVisit) =>
    freeSlots(day, v).map((o) => ({ value: `${o.doctor_id}|${o.time}`, label: label(o) }));
  const pick = (o?: Slot) => (o ? `${o.doctor_id}|${o.time}` : "");
  const offer = (v: DayVisit, why: string): ActionSpec => {
    const [a, b] = suggestSlots(day, v);
    return {
      title: `Offer ${v.name} a new time`,
      description: "She picks the one that suits her in the app.",
      submit: "Send both times",
      fields: [
        {
          name: "a",
          label: "First choice",
          type: "select",
          required: true,
          initial: pick(a),
          options: choices(v),
        },
        {
          name: "b",
          label: "Second choice",
          type: "select",
          required: true,
          initial: pick(b),
          options: choices(v),
        },
      ],
      check: (x) => (x["a"] === x["b"] ? "Choose two different times." : undefined),
      run: async (x) => {
        await change({
          action: "day_offer",
          id: v.id,
          offers: [parse(x["a"] ?? ""), parse(x["b"] ?? "")],
          text: v.state === "cancelled" ? "You cancelled your earlier time" : why,
        });
        if (guided) window.scrollTo({ top: 0 });
      },
    };
  };
  const settle = (v: DayVisit, why: string): ActionSpec => ({
    title: `Call ${v.name}`,
    description: "She has no smartphone. Agree a time on the call, then save it here.",
    submit: "Save the time she chose",
    fields: [
      {
        name: "a",
        label: "Time she chose",
        type: "select",
        required: true,
        initial: pick(suggestSlots(day, v)[0]),
        options: choices(v),
      },
    ],
    run: (x) =>
      change({
        action: "day_settle",
        id: v.id,
        ...parse(x["a"] ?? ""),
        ...(v.state === "cancelled" ? {} : { text: why }),
      }),
  });
  // In the story, the mother the visitor will follow comes first.
  const ordered = guided
    ? [...list].sort(
        (a, b) => Number(b.visit.id === "day-ritu") - Number(a.visit.id === "day-ritu"),
      )
    : list;
  return (
    <>
      <Section title={`Visits to sort out (${list.length})`}>
        {list.length === 0 ? (
          <EmptyNote>Every visit today has a doctor and an open clinic.</EmptyNote>
        ) : (
          <ul className="grid gap-3">
            {ordered.map(({ visit: v, why }) => (
              <li key={v.id} className="rounded-2xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h3 className="font-sans text-lg font-semibold">
                    {clock(v.time)}, {v.name}
                  </h3>
                  {v.phone_only && <Pill tone="quiet">No smartphone</Pill>}
                </div>
                <p className="text-muted-foreground">
                  {v.kind} · {doctor(v.doctor_id)}
                </p>
                <p className="mt-1">{why}.</p>
                {(!guided || v.id === "day-ritu") && (
                  <button
                    className="care-button care-button-primary mt-3"
                    onClick={() => setSpec(v.phone_only ? settle(v, why) : offer(v, why))}
                  >
                    {v.phone_only && <Phone size={16} aria-hidden="true" />}
                    {v.phone_only ? "Call her" : "Offer new times"}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>
      {waiting.length > 0 && (
        <Section title={`Waiting for her to choose (${waiting.length})`}>
          <ul className="divide-y divide-border">
            {waiting.map((v) => (
              <li key={v.id} className="py-3">
                <p className="font-semibold">{v.name}</p>
                <p className="text-muted-foreground">Offered {v.offers.map(label).join(" or ")}</p>
                {!guided && (
                  <button
                    className="min-h-11 font-semibold text-primary underline"
                    onClick={() =>
                      setSpec({
                        ...settle(v, v.reason),
                        description: "If she calls instead, save the time she chose here.",
                      })
                    }
                  >
                    She called and chose
                  </button>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}
      <ActionDialog spec={spec} onClose={() => setSpec(null)} />
    </>
  );
}

const VISIT_STATE: Record<DayVisit["state"], string> = {
  booked: "Booked",
  arrived: "Arrived",
  cancelled: "Cancelled",
  offered: "Choosing a time",
  moved: "Moved",
};
export function TodaysVisits() {
  const { space: s } = useCare();
  return (
    <Section title={`All visits today (${s.day.visits.length})`}>
      <ul className="divide-y divide-border">
        {s.day.visits.map((v) => (
          <li key={v.id} className="grid grid-cols-[5.5rem_minmax(0,1fr)_auto] gap-3 py-2">
            <span className="font-semibold">{clock(v.time)}</span>
            <span className="min-w-0">
              {v.name}
              <span className="block text-muted-foreground">
                {s.day.status.find((x) => x.id === v.doctor_id)?.name}
              </span>
            </span>
            <span className="text-muted-foreground">{VISIT_STATE[v.state]}</span>
          </li>
        ))}
      </ul>
    </Section>
  );
}
