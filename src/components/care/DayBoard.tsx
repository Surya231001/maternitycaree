import { useState } from "react";
import { Phone } from "lucide-react";
import { field, type DayStatus, type DayVisit } from "@/domain/care-foundation";
import {
  COVER_KIND,
  SIGNS,
  doctorFree,
  herChange,
  callsText,
  mayArrive,
  STATE_LABEL,
  STATES,
  clock,
  freeSlots,
  hasSpan,
  heldUntil,
  offerMessage,
  isGood,
  laterDays,
  openTheatres,
  problems,
  stateDetail,
  stateText,
  suggestSlots,
  urgentFirst,
  usedBy,
  visitProblem,
  type Language,
  type Slot,
  callNumber,
  dayTag,
} from "@/domain/ops";
import { allVisits, formatDay, formatTime, visitDay } from "@/domain/care-view";
import { AT, useStory } from "@/lib/story";
import { cn } from "@/lib/utils";
import { useCare } from "./space";
import { EmptyNote, Pill, Section } from "./bits";
import { ActionDialog, type ActionSpec } from "./ActionDialog";

const TIMES = Array.from({ length: 17 }, (_, i) => {
  const value = `${String(9 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`;
  return { value, label: clock(value) };
});
/** Time left, not a clock time, so it never clashes with the times of the visits. */
const minutesTo = (until: Date): string => {
  const n = Math.max(1, Math.ceil((until.getTime() - Date.now()) / 60_000));
  return `${n} more ${n === 1 ? "minute" : "minutes"}`;
};
const parse = (value: string): Slot => {
  const [doctor_id = "", time = ""] = value.split("|");
  return { doctor_id, time };
};

/** One form to change a doctor or a theatre. Everyone on the team sees the change. */
export function useStatusChange() {
  const { space, change } = useCare();
  return (
    s: DayStatus,
    preset?: { state: string; from: string; until: string },
    also?: (v: Record<string, string>) => string | undefined,
  ): ActionSpec => {
    const theatres = openTheatres(space.day, s);
    const late = (v: Record<string, string>) => v["state"] === "running_late";
    const spans = (v: Record<string, string>) => hasSpan(v["state"] ?? "");
    return {
      title: s.name,
      description: "Everyone on the team sees this straight away.",
      submit: "Save",
      fields: [
        {
          name: "state",
          label: s.kind === "doctor" ? "What’s happening today?" : "Right now",
          type: "select",
          required: true,
          initial: preset?.state ?? s.state,
          options: STATES[s.kind].map((value) => ({ value, label: STATE_LABEL[value] ?? value })),
        },
        {
          name: "from",
          label: "From",
          type: "select",
          required: true,
          initial: preset?.from ?? s.from ?? "",
          options: TIMES.slice(0, -1),
          when: spans,
        },
        {
          name: "until",
          label: "Until",
          type: "select",
          required: true,
          initial: preset?.until ?? s.until ?? "",
          options: TIMES.slice(1),
          when: spans,
        },
        {
          name: "starts",
          label: "Starts seeing mothers at",
          type: "select",
          required: true,
          initial: late({ state: s.state }) ? (s.until ?? "") : "",
          options: TIMES.slice(1),
          when: late,
        },
        ...(s.kind === "doctor"
          ? [
              {
                name: "theatre",
                label: "Which theatre?",
                type: "select" as const,
                required: true,
                initial: s.theatre_id ?? theatres[0]?.id ?? "none",
                options: [
                  ...theatres.map((t) => ({ value: t.id, label: t.name })),
                  { value: "none", label: "Not decided yet" },
                ],
                when: (v: Record<string, string>) => v["state"] === "in_theatre",
              },
            ]
          : []),
      ],
      check: (v) =>
        spans(v) && (v["from"] ?? "") >= (v["until"] ?? "")
          ? "The end must be after the start."
          : also?.(v),
      run: (v) =>
        change({
          action: "day_status",
          id: s.id,
          state: v["state"] ?? s.state,
          ...(spans(v) ? { from: v["from"] ?? "", until: v["until"] ?? "" } : {}),
          ...(late(v) ? { until: v["starts"] ?? "" } : {}),
          ...(v["state"] === "in_theatre" && v["theatre"] && v["theatre"] !== "none"
            ? { theatre_id: v["theatre"] }
            : {}),
        }),
    };
  };
}

/** Doctors and theatres in one list. */
export function StatusList() {
  const { space: s } = useCare();
  const story = useStory();
  const guided = story !== null;
  const theatre = story === AT.theatre;
  /** In the story the operation has to cover Ritu's 11:30 visit, which the next steps follow. */
  const open = (x: DayStatus) =>
    theatre && x.staff_id === "meera" && x.state === "available"
      ? edit(x, { state: "in_theatre", from: "11:00", until: "14:00" }, (v) =>
          v["state"] !== "in_theatre" ||
          (v["from"] ?? "") > "11:30" ||
          (v["until"] ?? "") <= "11:30"
            ? "In this story the operation covers Ritu’s 11:30 visit. Start by 11:30 am and end after it."
            : undefined,
        )
      : edit(x);
  const [spec, setSpec] = useState<ActionSpec | null>(null);
  const edit = useStatusChange();
  const { change } = useCare();
  const cover = s.day.cover;
  const lines = s.day.status.filter((x) => x.kind !== "clinic");
  const backup: ActionSpec = {
    title: "Today’s backup",
    description: "Who checks a mother when no doctor is free.",
    submit: "Save",
    fields: [
      {
        name: "kind",
        label: "Who is it?",
        type: "select",
        required: true,
        initial: cover?.kind ?? "nurse",
        options: Object.entries(COVER_KIND).map(([value, label]) => ({ value, label })),
      },
      { name: "name", label: "Name", type: "text", required: true, initial: cover?.name ?? "" },
    ],
    run: (x) =>
      change({
        action: "day_cover",
        kind: (x["kind"] ?? "nurse") as "doctor" | "nurse" | "partner",
        text: x["name"] ?? "",
      }),
  };
  return (
    <>
      <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
        {!guided && (
          <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-2">
            <div className="min-w-0">
              <p className="font-semibold">If no doctor is free</p>
              <p>
                {cover ? (
                  <>
                    {cover.name}
                    <span className="text-muted-foreground"> · {COVER_KIND[cover.kind]}</span>
                  </>
                ) : (
                  "No backup set"
                )}
              </p>
            </div>
            <button
              className="min-h-11 px-2 font-semibold text-primary underline"
              aria-label="Change today’s backup"
              onClick={() => setSpec(backup)}
            >
              Change
            </button>
          </li>
        )}
        {lines.map((x) => (
          <li
            key={x.id}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-2"
          >
            <div className="min-w-0">
              <p className="font-semibold">{x.name}</p>
              <p className="flex items-start gap-2">
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-[0.45rem] size-2.5 shrink-0 rounded-full",
                    isGood(x.state) ? "bg-primary" : "bg-destructive",
                  )}
                />
                <span>
                  {stateText(x)}
                  {stateDetail(s.day, x) && (
                    <span className="text-muted-foreground"> · {stateDetail(s.day, x)}</span>
                  )}
                </span>
              </p>
            </div>
            {(!guided || theatre) && !usedBy(s.day, x.id) && (
              <button
                className="min-h-11 px-2 font-semibold text-primary underline"
                aria-label={`Change ${x.name}`}
                onClick={() => setSpec(open(x))}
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
  const list = urgentFirst(problems(day));
  const asked = day.visits.filter((v) => ["asked", "come_now", "can_wait"].includes(v.state));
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
          text: herChange(v) ?? why,
        });
        if (guided && v.id === "day-ritu") window.scrollTo({ top: 0 });
      },
    };
  };
  /** The messages go out together, so the team's time is left for the calls. */
  const withApp = list.filter((x) => !x.visit.phone_only && suggestSlots(day, x.visit).length > 0);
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
            text: herChange(visit) ?? why,
          })
        ).day;
      }
    },
  };
  const [copied, setCopied] = useState("");
  const copy = async (v: DayVisit, language: Language) => {
    try {
      await navigator.clipboard.writeText(offerMessage(day, v, language));
      setCopied(v.id + language);
    } catch {
      setCopied("");
    }
  };
  const holdText = (v: DayVisit) => {
    const until = heldUntil(v);
    if (!until) return "";
    return until > new Date()
      ? `Both times are held for her for ${minutesTo(until)}.`
      : "The times are no longer held. Call her.";
  };
  const days = (v: DayVisit) =>
    laterDays(day.date, v.move_by).map((value) => ({ value, label: formatDay(value) }));
  /** A new day is only half an answer without a time and a doctor. */
  const newDay = (
    v: DayVisit,
    when: (x: Record<string, string>) => boolean,
  ): ActionSpec["fields"] => [
    {
      name: "day_time",
      label: "What time?",
      type: "select",
      required: true,
      initial: v.time,
      options: TIMES.slice(0, -1),
      when,
    },
    {
      name: "day_doctor",
      label: "With which doctor?",
      type: "select",
      required: true,
      initial: v.doctor_id,
      options: day.status
        .filter((x) => x.kind === "doctor")
        .map((x) => ({ value: x.id, label: x.name })),
      when,
    },
  ];
  const script = [
    { language: "English", lines: [SIGNS.en.ask, SIGNS.en.then] },
    { language: "हिन्दी", lines: [SIGNS.hi.ask, SIGNS.hi.then] },
  ];
  const free = doctorFree(day);
  const partner = day.cover?.kind === "partner" ? day.cover.name : "";
  /** What to tell her when no doctor has decided: come here to the backup, or go to the partner hospital. */
  const send = partner ? `Send her to ${partner} now.` : "Ask her to come in now.";
  const checks = partner
    ? ""
    : day.cover
      ? ` ${day.cover.name} will check her.`
      : " Set today’s backup first, so someone can see her.";
  /** The care team is not medical: anything unusual goes to a doctor, and nobody guesses. */
  const settle = (v: DayVisit, why: string): ActionSpec => ({
    title: v.state === "offered" ? `${v.name}’s answer` : `Call ${v.name}`,
    description: [callNumber(v), "Ask this first, on every call."].filter(Boolean).join(" "),
    script,
    submit: "Save",
    fields: [
      {
        name: "result",
        label: "What happened?",
        type: "select",
        required: true,
        initial:
          choices(v).length > 0 && v.state !== "other_day"
            ? "chose"
            : days(v).length > 0
              ? "later"
              : "ask",
        options: [
          ...(choices(v).length > 0 ? [{ value: "chose", label: "She chose a time today" }] : []),
          ...(days(v).length > 0
            ? [{ value: "later", label: "She needs another day" }]
            : [{ value: "ask", label: "She can’t come today. Ask a doctor" }]),
          { value: "refused", label: "She doesn’t want a visit. Tell a doctor" },
          { value: "none", label: "No answer" },
        ],
      },
      {
        name: "signs",
        label: "Any warning sign?",
        type: "select",
        required: true,
        options: [
          { value: "none", label: "No, none of them" },
          { value: "yes", label: "Yes. A doctor must decide now" },
        ],
        when: (x) => x["result"] !== "none",
      },
      {
        name: "a",
        label: "Time she chose",
        type: "select",
        required: true,
        initial: pick(suggestSlots(day, v)[0]),
        options: choices(v),
        when: (x) => x["result"] === "chose" && x["signs"] !== "yes",
      },
      {
        name: "date",
        label: "Which day?",
        type: "select",
        required: true,
        initial: days(v)[0]?.value ?? "",
        options: days(v),
        when: (x) => x["result"] === "later" && x["signs"] !== "yes",
      },
      ...newDay(v, (x) => x["result"] === "later" && x["signs"] !== "yes"),
    ],
    run: (x) =>
      change(
        x["result"] === "none"
          ? { action: "day_no_answer", id: v.id }
          : x["signs"] === "yes"
            ? { action: "day_ask", id: v.id, text: "She has a warning sign", unwell: true }
            : x["result"] === "refused"
              ? { action: "day_ask", id: v.id, text: "She doesn’t want a new visit" }
              : x["result"] === "ask"
                ? { action: "day_ask", id: v.id, text: "She can’t come at any time left today" }
                : x["result"] === "later"
                  ? {
                      action: "day_later",
                      id: v.id,
                      date: x["date"] ?? "",
                      time: x["day_time"] ?? "",
                      doctor_id: x["day_doctor"] ?? v.doctor_id,
                      text: herChange(v) ?? why,
                      signs: "none",
                    }
                  : {
                      action: "day_settle",
                      id: v.id,
                      ...parse(x["a"] ?? ""),
                      signs: "none",
                      text: herChange(v) ?? why,
                    },
      ),
  });
  const byPhone = (v: DayVisit) => v.phone_only || v.state === "other_day" || choices(v).length < 2;
  const askedText = (v: DayVisit) => {
    // Nobody waits for a doctor who is mid-operation.
    if (!free) return `No doctor is free. ${send}${checks}`;
    const minutes = day.rules?.doctor_minutes ?? 15;
    const until = new Date(new Date(v.asked_at ?? Date.now()).getTime() + minutes * 60_000);
    return until > new Date()
      ? `Waiting for a doctor. No answer in ${minutesTo(until)}? ${send}${checks}`
      : `No doctor has answered. ${send}${checks}`;
  };
  const tell = (v: DayVisit): ActionSpec => ({
    title: `Call ${v.name}`,
    description: [
      callNumber(v),
      v.state === "can_wait"
        ? `Tell her the new day is ${formatDay(v.later_on ?? "")}. If she has a warning sign now, ask her to come in instead.`
        : `${v.state === "come_now" ? "Ask her to come in now." : `${send}${checks}`} If she can’t travel or is very unwell, tell her to call 112.`,
    ]
      .filter(Boolean)
      .join(" "),
    ...(v.state === "can_wait" ? { script } : {}),
    submit: "Save",
    fields: [
      {
        name: "result",
        label: "What happened?",
        type: "select",
        required: true,
        initial: "told",
        options: [
          { value: "told", label: "I told her" },
          { value: "none", label: "No answer" },
        ],
      },
      ...(v.state === "can_wait" ? newDay(v, (x) => x["result"] === "told") : []),
    ],
    run: (x) =>
      change(
        x["result"] === "none"
          ? { action: "day_no_answer", id: v.id }
          : {
              action: "day_told",
              id: v.id,
              ...(v.state === "can_wait"
                ? { time: x["day_time"] ?? "", doctor_id: x["day_doctor"] ?? v.doctor_id }
                : {}),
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
      {!guided && !free && (
        <div className="mb-7 rounded-2xl border border-destructive/60 bg-card p-4" role="status">
          <p className="text-lg font-semibold">
            {day.cover
              ? `No doctor is free right now. ${day.cover.name} is today’s backup.`
              : "No doctor is free, and no backup is set."}
          </p>
          <p className="mt-1">
            {day.cover
              ? partner
                ? "Send mothers marked See today there."
                : "Mothers marked See today can still come in."
              : "Set one before you call anyone."}
          </p>
        </div>
      )}
      {asked.length > 0 && (
        <Section title={`With a doctor (${asked.length})`}>
          <ul className="divide-y divide-border">
            {asked.map((v) => (
              <li key={v.id} className="py-3">
                <p className="font-semibold">
                  {clock(v.time)}, {v.name}
                </p>
                <p className="text-muted-foreground">{v.reason}</p>
                {v.calls > 0 && <p className="font-semibold">{callsText(v.calls)}.</p>}
                <p>
                  {v.state === "asked"
                    ? askedText(v)
                    : v.state === "come_now"
                      ? `${v.decided_by ?? "The doctor"} says: come in now.`
                      : `${v.decided_by ?? "The doctor"} says to see her on ${formatDay(v.later_on ?? "")}.`}
                </p>
                <button
                  className="care-button care-button-primary mt-3"
                  onClick={() => setSpec(tell(v))}
                >
                  <Phone size={16} aria-hidden="true" />
                  {v.state === "can_wait"
                    ? "Call her"
                    : partner && v.state === "asked"
                      ? `Send her to ${partner}`
                      : "Ask her to come in"}
                </button>
              </li>
            ))}
          </ul>
        </Section>
      )}
      <Section title={`Visits to sort out (${list.length})`}>
        {list.length === 0 ? (
          <EmptyNote>Every visit today has a doctor.</EmptyNote>
        ) : (
          <>
            {!guided && (
              <p className="mb-4 text-muted-foreground">
                Only visits with a problem are here. Everyone else is in All visits today, just
                below.
              </p>
            )}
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
                    {dayTag(v) && <Pill tone="quiet">{dayTag(v)}</Pill>}
                    {v.see_today && <Pill tone="coral">See today</Pill>}
                  </div>
                  <p className="text-muted-foreground">
                    {v.kind} · {doctor(v.doctor_id)}
                  </p>
                  <p className="mt-1">{why}.</p>
                  {v.see_today && (
                    <p className="mt-1">
                      {v.see_today}. Only a doctor can move her to another day.
                    </p>
                  )}
                  {v.calls > 0 && <p className="mt-1 font-semibold">{callsText(v.calls)}.</p>}
                  <button
                    className={`care-button mt-3 ${guided && v.id !== "day-ritu" ? "care-button-quiet" : "care-button-primary"}`}
                    onClick={() => setSpec(byPhone(v) ? settle(v, why) : offer(v, why))}
                  >
                    {byPhone(v) && <Phone size={16} aria-hidden="true" />}
                    {byPhone(v) ? "Call her" : "Offer new times"}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </Section>
      {!guided && day.rules && (
        <p className="pb-6 text-sm text-muted-foreground">
          Rules for moving a visit: version {day.rules.version},{" "}
          {day.rules.status === "approved"
            ? `approved by ${day.rules.approved_by ?? ""} on ${formatDay(day.rules.approved_on ?? "")}.`
            : "draft. No doctor has approved them yet."}
        </p>
      )}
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
                        onClick={() => void copy(v, "en")}
                      >
                        {copied === `${v.id}en` ? "Copied. Paste it" : "Copy WhatsApp message"}
                      </button>
                      <button
                        className="min-h-11 font-semibold text-primary underline"
                        onClick={() => void copy(v, "hi")}
                      >
                        {copied === `${v.id}hi` ? "Copied. Paste it" : "Copy in Hindi"}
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
  asked: "With a doctor",
  come_now: "Come in now",
  can_wait: "With a doctor",
  coming: "Coming in now",
  later: "Another day",
  other_day: "Wants another day",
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
                (v.state === "offered"
                  ? "Has two times to choose from"
                  : v.state === "coming" || v.state === "come_now"
                    ? !v.decided_by && s.day.cover?.kind === "partner"
                      ? `Sent to ${s.day.cover.name}`
                      : "Coming in now. A nurse or doctor must see her first"
                    : v.state === "asked"
                      ? "A doctor is deciding when to see her"
                      : "Not told yet")}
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
          <li
            key={v.id}
            className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] gap-x-3 py-2 sm:grid-cols-[5.5rem_minmax(0,1fr)_auto]"
          >
            <span className="font-semibold">{clock(v.time)}</span>
            <span className="min-w-0">{v.name}</span>
            <span className="text-right text-muted-foreground">
              {["booked", "moved"].includes(v.state) && visitProblem(s.day, v)
                ? "Needs a new time"
                : VISIT_STATE[v.state]}
              {v.state === "later" && v.later_on && (
                <span className="block">
                  {formatDay(v.later_on)}
                  {v.later_time && `, ${clock(v.later_time)}`}
                </span>
              )}
            </span>
            <span className="col-span-2 col-start-2 text-muted-foreground">
              {v.kind} · {s.day.status.find((x) => x.id === v.doctor_id)?.name}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** Booked visits after today, so nobody has to look in a second place for who is coming. */
export function ComingDays() {
  const { space: s } = useCare();
  const name = (id: string) => s.personas.find((p) => p.id === id)?.name ?? "";
  const list = allVisits(s.appointments, s.day)
    .filter((v) => field(v, "status") === "confirmed" && visitDay(v) > s.day.date)
    .sort((a, b) => field(a, "confirmed_for").localeCompare(field(b, "confirmed_for")));
  const asked = s.appointments.filter((v) =>
    ["requested", "sent_to_scheduling"].includes(field(v, "status")),
  ).length;
  return (
    <Section title={`Booked for the next days (${list.length})`}>
      <ul className="divide-y divide-border">
        {list.map((v) => (
          <li key={field(v, "id")} className="py-2">
            <span className="font-semibold">
              {formatDay(visitDay(v))}, {clock(formatTime(field(v, "confirmed_for")))}
            </span>
            <span className="block">
              {field(v, "child_id")
                ? `${s.child_names[field(v, "child_id")] ?? "Baby"}, child of ${name(field(v, "patient_id"))}`
                : name(field(v, "patient_id"))}
              <span className="text-muted-foreground"> · {field(v, "type").toLowerCase()}</span>
            </span>
          </li>
        ))}
      </ul>
      {asked > 0 && (
        <p className="mt-3 text-muted-foreground">
          {asked} more asked for a visit and need a time. They are in Follow-ups.
        </p>
      )}
    </Section>
  );
}
