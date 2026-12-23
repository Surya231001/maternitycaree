import { useState } from "react";
import { field } from "@/domain/care-foundation";
import {
  addDays,
  daysBetween,
  formatDateTime,
  formatDay,
  isPastDue,
  isSunday,
  istDate,
  visitColumn,
  visitDay,
  visitStatus,
  type BoardColumn,
  type CareRow,
} from "@/domain/care-view";
import { cn } from "@/lib/utils";
import { useCare } from "./space";
import { EmptyNote, Pill, Section } from "./bits";
import { ActionDialog, type ActionSpec } from "./ActionDialog";
import { ComingDays, StatusList, TodaysVisits, VisitsToSort } from "./DayBoard";
import { BirthPlans } from "./BirthPlans";
import { DayLog } from "./DayLog";
import { SIGNS, laterDays, problems } from "@/domain/ops";
import { useStory } from "@/lib/story";
import { ImportVisits } from "./ImportVisits";

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const FILTERS = [
  { id: "all", label: "All" },
  { id: "overdue", label: "Overdue" },
  { id: "unconfirmed", label: "Visits to confirm" },
  { id: "missed", label: "Missed visits" },
] as const;
const COLUMNS: { id: BoardColumn; label: string }[] = [
  { id: "to_do", label: "To do" },
  { id: "waiting", label: "Waiting" },
  { id: "done", label: "Done" },
];
const missedText = (days: number) =>
  days < 1 ? "Missed today" : `Missed ${days} ${days === 1 ? "day" : "days"} ago`;
/** The same warning signs as on every other call. */
const SCRIPT = [
  { language: "English", lines: [SIGNS.en.ask, SIGNS.en.then] },
  { language: "हिन्दी", lines: [SIGNS.hi.ask, SIGNS.hi.then] },
];
/** She has a newer visit booked, so nobody needs to call about the one she missed. */
const isRebooked = (v: CareRow, all: CareRow[]) =>
  field(v, "status") === "missed" &&
  all.some(
    (x) =>
      field(x, "status") === "confirmed" &&
      field(x, "patient_id") === field(v, "patient_id") &&
      field(x, "child_id") === field(v, "child_id") &&
      field(x, "type") === field(v, "type") &&
      field(x, "confirmed_for") > field(v, "requested_for"),
  );
type Item = {
  kind: "task" | "visit";
  row: CareRow;
  column: BoardColumn;
  overdue: boolean;
  when: string;
};

const TABS = [
  { id: "today", label: "Today" },
  { id: "plans", label: "Birth plans" },
  { id: "follow", label: "Follow-ups" },
] as const;

/*
 * Requirement: the care team opens one page in the morning and never needs a second sheet.
 * Today: what changed and who it affects. Birth plans: what each mother says. Follow-ups: calls and bookings.
 */
export function CoordinatorHome() {
  const { space: s } = useCare();
  const guided = useStory() !== null;
  const [picked, setTab] = useState<(typeof TABS)[number]["id"]>("today");
  // The story shows one part at a time and has no tabs.
  const tab = guided ? "today" : picked;
  const count = {
    today: problems(s.day).length,
    plans: s.stays.filter((x) => x.plan === "unsure").length,
    follow: 0,
  };
  return (
    <>
      <section className="py-7">
        <h1 className="text-3xl leading-tight sm:text-4xl">Today at the hospital</h1>
        <p className="mt-2 text-lg text-muted-foreground">{formatDay(s.day.date)}</p>
        {!guided && (
          <div role="tablist" aria-label="Care team views" className="mt-5 flex flex-wrap gap-2">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                className={cn(
                  "care-button",
                  tab === t.id ? "care-button-primary" : "care-button-quiet",
                )}
                onClick={() => setTab(t.id)}
              >
                {t.label}
                {count[t.id] > 0 &&
                  ` · ${count[t.id]} ${t.id === "today" ? "to sort out" : "unsure"}`}
              </button>
            ))}
          </div>
        )}
      </section>
      {tab === "today" && (
        <>
          <div className="pb-5">
            <ImportVisits />
          </div>
          <VisitsToSort />
          <TodaysVisits />
          {!guided && <ComingDays />}
          {!guided && <FromMothers />}
          <Section title="Who and what is available">
            <StatusList />
          </Section>
          {!guided && <DayLog />}
        </>
      )}
      {tab === "plans" && <BirthPlans />}
      {tab === "follow" && <FollowUps />}
    </>
  );
}

/** What mothers did for themselves, so the care team never works from an old picture. */
function FromMothers() {
  const { space: s } = useCare();
  const today = s.today || istDate(new Date());
  const name = (id: string) => s.personas.find((p) => p.id === id)?.name ?? "";
  const booked = s.appointments.filter(
    (v) =>
      field(v, "handled_by") === field(v, "patient_id") &&
      field(v, "status") === "confirmed" &&
      istDate(field(v, "updated_at")) === today,
  );
  if (booked.length === 0) return null;
  return (
    <Section title={`Booked by mothers today (${booked.length})`}>
      <ul className="divide-y divide-border">
        {booked.map((v) => (
          <li key={field(v, "id")} className="py-3">
            <p className="font-semibold">{name(field(v, "patient_id"))}</p>
            <p className="text-muted-foreground">
              {formatDateTime(field(v, "confirmed_for"))} · {field(v, "location").split(",")[0]}
            </p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function FollowUps() {
  const { space: s, change, saving } = useCare();
  const today = s.today || istDate(new Date());
  const now = new Date();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [spec, setSpec] = useState<ActionSpec | null>(null);
  const [failed, setFailed] = useState("");
  const name = (id: string) => s.personas.find((p) => p.id === id)?.name ?? "";
  const phoneOnly = (patientId: string) =>
    s.profiles.find((p) => field(p, "id") === patientId)?.["has_smartphone"] === false;
  const who = (r: CareRow) =>
    field(r, "child_id")
      ? `${s.child_names[field(r, "child_id")] ?? "Baby"}, child of ${name(field(r, "patient_id"))}`
      : name(field(r, "patient_id"));

  const items: Item[] = [
    ...s.tasks.map((row): Item => {
      const status = field(row, "status");
      return {
        kind: "task",
        row,
        column: status === "done" ? "done" : status === "waiting" ? "waiting" : "to_do",
        overdue: status !== "done" && isPastDue(field(row, "due_at"), now),
        when: field(row, "due_at"),
      };
    }),
    ...s.appointments.map((row): Item => ({
      kind: "visit",
      row,
      column: isRebooked(row, s.appointments) ? "done" : visitColumn(field(row, "status")),
      overdue: false,
      when: field(row, "confirmed_for") || field(row, "requested_for"),
    })),
  ].filter((i) => {
    const status = field(i.row, "status");
    if (filter === "overdue") return i.overdue;
    if (filter === "unconfirmed")
      return i.kind === "visit" && ["requested", "sent_to_scheduling"].includes(status);
    if (filter === "missed")
      return i.kind === "visit" && status === "missed" && i.column !== "done";
    return true;
  });
  const sorted = (column: BoardColumn) =>
    items
      .filter((i) => i.column === column)
      .sort((a, b) => Number(b.overdue) - Number(a.overdue) || a.when.localeCompare(b.when));

  const place = (v: CareRow, action: "visit_confirm" | "visit_rebook"): ActionSpec => ({
    title: action === "visit_confirm" ? "Confirm visit" : `Call ${who(v)}`,
    description:
      action === "visit_confirm"
        ? `${who(v)} sees this as Confirmed straight away.`
        : "Ask this first. Then agree the day, time and doctor with her.",
    ...(action === "visit_rebook" ? { script: SCRIPT } : {}),
    submit: action === "visit_confirm" ? "Confirm visit" : "Save",
    fields: [
      ...(action === "visit_rebook"
        ? [
            {
              name: "signs",
              label: "Any warning sign?",
              type: "select" as const,
              required: true,
              options: [
                { value: "none", label: "No, none of them" },
                { value: "yes", label: "Yes" },
              ],
            },
          ]
        : []),
      {
        name: "date",
        label: "Date",
        type: "date",
        required: true,
        min: today,
        initial:
          action === "visit_confirm" && visitDay(v) >= today
            ? visitDay(v)
            : (laterDays(today, field(v, "book_by"))[0] ?? ""),
      },
      { name: "time", label: "Time", type: "time", required: true, initial: "10:00" },
      {
        name: "doctor",
        label: "Doctor",
        type: "select",
        required: true,
        options: s.day.status
          .filter((x) => x.kind === "doctor")
          .map((x) => ({ value: x.id, label: x.name })),
      },
      {
        name: "text",
        label: "Place",
        type: "text",
        required: true,
        initial: field(v, "location") || "Check-up room 1, first floor",
      },
    ],
    check: (x) => {
      if (x["signs"] === "yes")
        return "Don’t book a later day. Ask her to come in now, and tell a doctor.";
      const d = x["date"] ?? "";
      const t = x["time"] ?? "";
      const last = field(v, "book_by");
      if (d < today) return "Choose today or a later date.";
      if (last && d > last)
        return `Too late for her stage. Choose ${formatDay(last)} or earlier. Only a doctor can agree to wait longer.`;
      if (isSunday(d)) return "The clinic is closed on Sundays.";
      if (
        t < field(s.clinic, "opening_time").slice(0, 5) ||
        t > field(s.clinic, "closing_time").slice(0, 5)
      )
        return "Choose a time within clinic hours.";
      return undefined;
    },
    run: async (x) => {
      await change({
        action,
        id: field(v, "id"),
        date: x["date"] ?? "",
        time: x["time"] ?? "",
        text: `${s.day.status.find((d) => d.id === x["doctor"])?.name ?? ""}, ${x["text"] ?? ""}`,
        doctor_id: x["doctor"] ?? "",
        ...(action === "visit_rebook" ? { request_key: crypto.randomUUID() } : {}),
      });
      // The call to rebook her is done too, so it doesn't stay on the list.
      const open = s.tasks.find(
        (t) =>
          action === "visit_rebook" &&
          field(t, "patient_id") === field(v, "patient_id") &&
          field(t, "status") !== "done" &&
          /rebook/i.test(field(t, "title")),
      );
      if (open)
        await change({
          action: "task_done",
          id: field(open, "id"),
          text: `Rebooked for ${formatDay(x["date"] ?? "")}`,
        });
    },
  });
  const decline = (v: CareRow): ActionSpec => ({
    title: "Decline request",
    description: `${who(v)} sees that the request was declined.`,
    submit: "Decline request",
    fields: [{ name: "text", label: "Reason", type: "textarea", required: true }],
    run: (x) => change({ action: "visit_decline", id: field(v, "id"), text: x["text"] ?? "" }),
  });
  const call = (t: CareRow): ActionSpec => ({
    title: "Log a call",
    description: field(t, "title"),
    submit: "Save call",
    fields: [
      {
        name: "result",
        label: "Result",
        type: "select",
        required: true,
        initial: "answered",
        options: [
          { value: "answered", label: "Answered" },
          { value: "no_answer", label: "No answer" },
        ],
      },
      { name: "text", label: "Note", type: "text" },
    ],
    run: (x) =>
      change({
        action: "task_call",
        id: field(t, "id"),
        result: x["result"] === "no_answer" ? "no_answer" : "answered",
        ...(x["text"]?.trim() ? { text: x["text"].trim() } : {}),
      }),
  });
  const next = (t: CareRow): ActionSpec => ({
    title: "Set the next date",
    description: field(t, "title"),
    submit: "Save date",
    fields: [
      {
        name: "date",
        label: "Next date",
        type: "date",
        required: true,
        min: today,
        initial: addDays(today, 1),
      },
    ],
    check: (x) => ((x["date"] ?? "") < today ? "Choose today or a later date." : undefined),
    run: (x) => change({ action: "task_next", id: field(t, "id"), date: x["date"] ?? "" }),
  });
  const done = (t: CareRow): ActionSpec => ({
    title: "Complete task",
    description: field(t, "title"),
    submit: "Mark done",
    fields: [{ name: "text", label: "Outcome", type: "textarea", required: true }],
    run: (x) => change({ action: "task_done", id: field(t, "id"), text: x["text"] ?? "" }),
  });
  const accept = async (id: string) => {
    setFailed("");
    try {
      await change({ action: "accept_handover", id });
    } catch {
      setFailed("We couldn’t save this. Please try again.");
    }
  };
  const send = async (id: string) => {
    setFailed("");
    try {
      await change({ action: "visit_send", id });
    } catch {
      setFailed("We couldn’t save this. Please try again.");
    }
  };

  const card = (i: Item) => {
    const r = i.row;
    const status = field(r, "status");
    const calls = s.calls.filter((c) => field(c, "task_id") === field(r, "id"));
    return (
      <li key={i.kind + field(r, "id")} className="rounded-2xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold tracking-wide text-primary uppercase">
            {i.kind === "task" ? "Task" : "Visit"}
          </span>
          {i.overdue && <Pill tone="coral">Overdue</Pill>}
          {i.kind === "visit" && (
            <Pill tone={status === "confirmed" ? "teal" : "quiet"}>
              {visitStatus(status).label}
            </Pill>
          )}
          {phoneOnly(field(r, "patient_id")) && <Pill tone="quiet">No smartphone, call her</Pill>}
        </div>
        <h3 className="mt-2 font-sans text-lg font-semibold">
          {i.kind === "task" ? field(r, "title") : cap(field(r, "type"))}
        </h3>
        <p>{who(r)}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {i.kind === "task"
            ? `Due ${formatDay(istDate(field(r, "due_at")))}`
            : `${field(r, "handled_by") === field(r, "patient_id") ? "Booked by her in the app" : field(r, "handled_by") ? `Handled by ${name(field(r, "handled_by"))}` : "Not yet handled"} · ${
                status === "confirmed"
                  ? formatDateTime(field(r, "confirmed_for"))
                  : status === "missed"
                    ? missedText(daysBetween(visitDay(r), today))
                    : formatDay(visitDay(r))
              }`}
        </p>
        {i.kind === "visit" &&
          i.column !== "done" &&
          status === "missed" &&
          field(r, "book_by") && (
            <p className="mt-1 font-semibold">
              See her by {formatDay(field(r, "book_by"))}. Only a doctor can agree to wait longer.
            </p>
          )}
        {field(r, "location") && (
          <p className="text-sm text-muted-foreground">{field(r, "location")}</p>
        )}
        {field(r, "status_reason") && <p className="mt-1">{field(r, "status_reason")}</p>}
        {field(r, "outcome") && <p className="mt-1">{field(r, "outcome")}</p>}
        {calls.map((c) => (
          <p key={field(c, "id")} className="mt-1 text-sm text-muted-foreground">
            Call {formatDay(istDate(field(c, "created_at")))}:{" "}
            {field(c, "result") === "no_answer" ? "no answer" : "answered"}
            {field(c, "note") ? ` · ${field(c, "note")}` : ""}
          </p>
        ))}
        <div className="mt-3 flex flex-wrap gap-2">
          {i.kind === "visit" && status === "requested" && (
            <button
              className="care-button care-button-quiet"
              disabled={saving}
              onClick={() => send(field(r, "id"))}
            >
              Send to scheduling
            </button>
          )}
          {i.kind === "visit" && ["requested", "sent_to_scheduling"].includes(status) && (
            <>
              <button
                className="care-button care-button-primary"
                onClick={() => setSpec(place(r, "visit_confirm"))}
              >
                Confirm
              </button>
              <button className="care-button care-button-quiet" onClick={() => setSpec(decline(r))}>
                Decline
              </button>
            </>
          )}
          {i.kind === "visit" && i.column !== "done" && status === "missed" && (
            <button
              className="care-button care-button-primary"
              onClick={() => setSpec(place(r, "visit_rebook"))}
            >
              Call and rebook
            </button>
          )}
          {i.kind === "task" &&
            status !== "done" &&
            field(r, "title").toLowerCase().includes("handover") && (
              <button
                className="care-button care-button-primary"
                disabled={saving}
                onClick={() => accept(field(r, "id"))}
              >
                Mark accepted
              </button>
            )}
          {i.kind === "task" && status !== "done" && (
            <>
              <button className="care-button care-button-primary" onClick={() => setSpec(done(r))}>
                Complete
              </button>
              <button className="care-button care-button-quiet" onClick={() => setSpec(call(r))}>
                Log a call
              </button>
              <button className="care-button care-button-quiet" onClick={() => setSpec(next(r))}>
                Set next date
              </button>
            </>
          )}
        </div>
      </li>
    );
  };

  return (
    <>
      <section className="border-t border-border py-7">
        <h2 className="text-2xl">Calls and bookings</h2>
        <div role="group" aria-label="Filters" className="mt-4 flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              aria-pressed={filter === f.id}
              className={cn(
                "care-button",
                filter === f.id ? "care-button-primary" : "care-button-quiet",
              )}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
        {failed && (
          <p role="alert" className="mt-3 text-destructive">
            {failed}
          </p>
        )}
      </section>
      <div className="grid gap-6 border-t border-border py-7 lg:grid-cols-3">
        {COLUMNS.map((c) => {
          const list = sorted(c.id);
          return (
            <section key={c.id} aria-label={c.label}>
              <h2 className="text-2xl">
                {c.label} <span className="text-lg text-muted-foreground">({list.length})</span>
              </h2>
              {list.length === 0 ? (
                <div className="mt-4">
                  <EmptyNote>Nothing here.</EmptyNote>
                </div>
              ) : (
                <ul className="mt-4 grid gap-3">{list.map(card)}</ul>
              )}
            </section>
          );
        })}
      </div>
      <ActionDialog spec={spec} onClose={() => setSpec(null)} />
    </>
  );
}
