import { useState } from "react";
import { Phone } from "lucide-react";
import type { DayStatus, DayVisit } from "@/domain/care-foundation";
import {
  SHE_CANCELLED,
  callsText,
  mayArrive,
  STATE_LABEL,
  STATES,
  clock,
  freeSlots,
  heldUntil,
  offerMessage,
  isGood,
  needsUntil,
  problems,
  stateText,
  suggestSlots,
  type Slot,
} from "@/domain/ops";
import { formatTime } from "@/domain/care-view";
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
          text: v.state === "cancelled" ? SHE_CANCELLED : why,
        });
        if (guided) window.scrollTo({ top: 0 });
      },
    };
  };
  /** The messages go out together, so the team's time is left for the calls. */
  const withApp = list.filter((x) => !x.visit.phone_only);
  const offerAll: ActionSpec = {
    title: `Offer new times to ${withApp.length} mothers`,
    description: `${withApp.map((x) => x.visit.name).join(", ")}. Each gets two free times, one with her own doctor if there is one.`,
    submit: `Send to ${withApp.length} mothers`,
    fields: [],
    run: async () => {
      // One at a time, so two mothers are never offered the same slot.
      let now = day;
      for (const { visit, why } of withApp) {
        const offers = suggestSlots(now, visit);
        if (offers.length === 0) continue;
        now = (
          await change({
            action: "day_offer",
            id: visit.id,
            offers,
            text: visit.state === "cancelled" ? SHE_CANCELLED : why,
          })
        ).day;
      }
    },
  };
  const [copied, setCopied] = useState("");
  const copy = async (v: DayVisit) => {
    try {
      await navigator.clipboard.writeText(offerMessage(day, v));
      setCopied(v.id);
    } catch {
      setCopied("");
    }
  };
  const holdText = (v: DayVisit) => {
    const until = heldUntil(v);
    if (!until) return "";
    return until > new Date()
      ? `Both times are held until ${clock(formatTime(until.toISOString()))}.`
      : "The times are no longer held. Call her.";
  };
  const settle = (v: DayVisit, why: string): ActionSpec => ({
    title: v.state === "offered" ? `${v.name}’s answer` : `Call ${v.name}`,
    description: "If nobody answers, save that too. The front desk will then expect her.",
    submit: "Save",
    fields: [
      {
        name: "result",
        label: "What happened?",
        type: "select",
        required: true,
        initial: "chose",
        options: [
          { value: "chose", label: "She chose a time" },
          { value: "none", label: "No answer" },
        ],
      },
      {
        name: "a",
        label: "Time she chose",
        type: "select",
        required: choices(v).length > 0,
        initial: pick(suggestSlots(day, v)[0]),
        options: choices(v),
      },
    ],
    check: (x) => (x["result"] === "chose" && !x["a"] ? "Choose her time." : undefined),
    run: (x) =>
      change(
        x["result"] === "none"
          ? { action: "day_no_answer", id: v.id }
          : {
              action: "day_settle",
              id: v.id,
              ...parse(x["a"] ?? ""),
              ...(v.state === "cancelled" ? {} : { text: why }),
            },
      ),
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
          <>
            {!guided && withApp.length > 1 && (
              <button
                className="care-button care-button-primary mb-4"
                onClick={() => setSpec(offerAll)}
              >
                Offer new times to {withApp.length} mothers with the app
              </button>
            )}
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
                  {v.calls > 0 && <p className="mt-1 font-semibold">{callsText(v.calls)}.</p>}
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
          </>
        )}
      </Section>
      {waiting.length > 0 && (
        <Section title={`Waiting for her to choose (${waiting.length})`}>
          <ul className="divide-y divide-border">
            {waiting.map((v) => (
              <li key={v.id} className="py-3">
                <p className="font-semibold">{v.name}</p>
                <p className="text-muted-foreground">Offered {v.offers.map(label).join(" or ")}</p>
                {v.calls > 0 && <p className="font-semibold">{callsText(v.calls)}.</p>}
                {!guided && (
                  <>
                    <p>{holdText(v)}</p>
                    <p className="flex flex-wrap gap-x-6">
                      <button
                        className="min-h-11 font-semibold text-primary underline"
                        onClick={() => void copy(v)}
                      >
                        {copied === v.id ? "Copied. Paste it in WhatsApp" : "Copy WhatsApp message"}
                      </button>
                      <button
                        className="min-h-11 font-semibold text-primary underline"
                        onClick={() => setSpec(settle(v, v.reason))}
                      >
                        Save her answer
                      </button>
                    </p>
                  </>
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
/** For the front desk: who may walk in for a visit that can't go ahead. */
export function MayArrive() {
  const { space: s } = useCare();
  const list = mayArrive(s.day);
  if (list.length === 0) return null;
  return (
    <Section title={`May arrive without knowing (${list.length})`}>
      <p className="mb-3 text-muted-foreground">
        If one of them walks in, seat her and call the care team. Don’t send her home.
      </p>
      <ul className="divide-y divide-border">
        {list.map((v) => (
          <li key={v.id} className="py-3">
            <p className="font-semibold">
              {clock(v.time)}, {v.name}
            </p>
            <p className="text-muted-foreground">
              {callsText(v.calls) ||
                (v.state === "offered" ? "Has two times to choose from" : "Not told yet")}
            </p>
          </li>
        ))}
      </ul>
    </Section>
  );
}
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
