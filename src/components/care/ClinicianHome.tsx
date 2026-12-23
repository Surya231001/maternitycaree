import { useState } from "react";
import { ArrowLeft, Search } from "lucide-react";
import { field } from "@/domain/care-foundation";
import {
  REPORT_STATUS,
  STEP_LABEL,
  allVisits,
  formatDateTime,
  formatDay,
  formatTime,
  isPastDue,
  isUnanswered,
  istDate,
  sortQueue,
  sortSteps,
  stageLabel,
  type CareRow,
  visitDay,
  visitStatus,
  waitingLabel,
} from "@/domain/care-view";
import { AT, useStory } from "@/lib/story";
import { cn } from "@/lib/utils";
import { useCare } from "./space";
import { EmptyNote, Pill, Section } from "./bits";
import { ClinicalPicture, PatientQuestions, PlanChange, ReportEvidence } from "./ClinicalPicture";
import { ActionDialog, type ActionSpec } from "./ActionDialog";
import { useStatusChange } from "./DayBoard";
import { MotherList } from "./MotherList";
import { DayLog } from "./DayLog";
import { clock, laterDays, problems, stateText } from "@/domain/ops";
import type { DayVisit } from "@/domain/care-foundation";
import { Input } from "@/components/ui/input";

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const URGENCY: Record<string, string> = {
  urgent: "Urgent",
  same_day: "Same day",
  routine: "Routine",
};

export function ClinicianHome() {
  const { space: s, change, saving } = useCare();
  const step = useStory();
  const guided = step !== null;
  const edit = useStatusChange();
  const mine = s.day.status.find((x) => x.staff_id === s.activeId);
  // She sees every visit of the mothers in her care, but only her own bookings are hers to move.
  const own = s.day.status.find((d) => d.staff_id === s.activeId)?.id;
  const affected = problems(s.day).filter(
    (x) => x.visit.state !== "cancelled" && x.visit.doctor_id === own,
  ).length;
  const today = s.today || istDate(new Date());
  const now = new Date();
  const [tab, setTab] = useState<"queue" | "patients">("queue");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState("");
  const [spec, setSpec] = useState<ActionSpec | null>(null);
  const [failed, setFailed] = useState("");
  const name = (id: string) => s.personas.find((p) => p.id === id)?.name ?? "";
  const stage = (patientId: string) =>
    stageLabel(
      s.pregnancies.find((p) => field(p, "patient_id") === patientId),
      s.children.filter((c) => field(c, "mother_id") === patientId),
      today,
    );
  const queue = sortQueue(s.queue);
  // The story follows Ritu. She comes first among equally urgent reports, never above an urgent one.
  if (step === AT.alert)
    queue.sort((a, b) =>
      field(a, "urgency") === field(b, "urgency")
        ? Number(field(b, "patient_id") === "ritu") - Number(field(a, "patient_id") === "ritu")
        : 0,
    );
  const open = queue.filter(isUnanswered);
  const answered = queue.filter((a) => field(a, "status") === "answered");
  const approvals = s.plan_changes.filter(
    (c) => field(c, "status") === "proposed" && field(c, "proposed_by") !== s.activeId,
  );
  const patients = s.personas
    .filter((p) => p.role === "patient" && s.assigned_ids.includes(p.id))
    .filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()));

  const myVisits = s.day.visits.filter(
    (v) => v.doctor_id === mine?.id && ["booked", "arrived", "offered", "moved"].includes(v.state),
  );
  const toDecide = s.day.visits.filter((v) => v.state === "asked");
  const week = () => {
    const end = new Date(`${s.day.date}T00:00:00Z`);
    end.setUTCDate(end.getUTCDate() + 7);
    return laterDays(s.day.date, end.toISOString().slice(0, 10));
  };
  const decide = (v: DayVisit): ActionSpec => ({
    title: `When should ${v.name} be seen?`,
    description: "The care team calls her with your answer. Your name is kept with it.",
    submit: "Save",
    fields: [
      {
        name: "decision",
        label: "Your decision",
        type: "select",
        required: true,
        initial: "now",
        options: [
          { value: "now", label: "Come in now" },
          { value: "wait", label: "Safe to wait for another day" },
        ],
      },
      {
        name: "date",
        label: "See her on",
        type: "select",
        required: true,
        initial: week()[0] ?? "",
        options: week().map((value) => ({ value, label: formatDay(value) })),
        when: (x) => x["decision"] === "wait",
      },
    ],
    run: (x) =>
      change(
        x["decision"] === "wait"
          ? { action: "day_decide", id: v.id, decision: "wait", date: x["date"] ?? "" }
          : { action: "day_decide", id: v.id, decision: "now" },
      ),
  });
  const isExample = (a: CareRow) =>
    step === AT.alert &&
    field(a, "patient_id") === "ritu" &&
    /dizz|tired/i.test(field(a, "symptom"));
  const outcome = (a: CareRow): ActionSpec => ({
    title: `Reply to ${name(field(a, "patient_id"))}`,
    description: "She sees this in the app straight away.",
    submit: "Send reply",
    fields: [
      {
        name: "text",
        label: "Reply",
        type: "textarea",
        required: true,
        initial: isExample(a)
          ? "Thank you for telling me. I want to see you today and check your blood. Please don’t miss your visit. If you faint, bleed or find it hard to breathe, come at once."
          : "",
      },
      {
        name: "follow_up",
        label: "Ask the coordinator to",
        type: "text",
        initial: isExample(a) ? "Make sure Ritu is seen today" : "",
      },
      { name: "date", label: "By", type: "date", initial: today, min: today },
    ],
    check: (v) => (v["follow_up"]?.trim() && !v["date"] ? "Choose a follow-up date." : undefined),
    run: async (v) => {
      await change({
        action: "answer_alert",
        id: field(a, "id"),
        text: v["text"] ?? "",
        ...(v["follow_up"]?.trim()
          ? {
              follow_up: v["follow_up"].trim(),
              follow_up_date: v["date"] ?? today,
              request_key: crypto.randomUUID(),
            }
          : {}),
      });
      if (guided) window.scrollTo({ top: 0 });
    },
  });
  const close = (a: CareRow): ActionSpec => ({
    title: "Close report",
    description: "The reason is kept with the report.",
    submit: "Close report",
    fields: [{ name: "text", label: "Reason for closing", type: "textarea", required: true }],
    run: (v) => change({ action: "close_alert", id: field(a, "id"), text: v["text"] ?? "" }),
  });
  const acknowledge = async (id: string) => {
    setFailed("");
    try {
      await change({ action: "ack_alert", id });
    } catch {
      setFailed("We couldn’t save this. Please try again.");
    }
  };

  const row = (a: CareRow, actions: boolean) => {
    const status = field(a, "status");
    const urgent = field(a, "urgency") === "urgent";
    const overdue = status === "saved" && isPastDue(field(a, "due_at"), now);
    return (
      <li
        key={field(a, "id")}
        className={cn(
          "rounded-2xl border bg-card p-4",
          urgent && ["saved", "seen"].includes(status) ? "border-destructive/60" : "border-border",
        )}
      >
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-sans text-lg font-semibold">{name(field(a, "patient_id"))}</h3>
          <span className="text-muted-foreground">{stage(field(a, "patient_id"))}</span>
          <span
            className={cn(
              "rounded-full px-3 py-1 text-sm font-semibold",
              urgent
                ? "bg-destructive text-destructive-foreground"
                : "bg-muted text-muted-foreground",
            )}
          >
            {URGENCY[field(a, "urgency")] ?? field(a, "urgency")}
          </span>
          {status === "seen" && <Pill>Seen</Pill>}
          {overdue && (
            <Pill tone="coral">
              {a["moved"] === true ? `Late, passed to ${name(field(a, "owner_id"))}` : "Late"}
            </Pill>
          )}
        </div>
        <p className="mt-2 text-lg">
          {cap(field(a, "symptom"))} · {field(a, "severity")}
          {field(a, "child_id") ? ` · ${s.child_names[field(a, "child_id")] ?? ""}` : ""}
        </p>
        {field(a, "note") && <p className="mt-1 text-muted-foreground">“{field(a, "note")}”</p>}
        {["saved", "seen"].includes(status) && <ReportEvidence alert={a} />}
        <p className="mt-2 text-sm text-muted-foreground">
          {["saved", "seen"].includes(status)
            ? `Waiting ${waitingLabel(field(a, "created_at"), now)}`
            : `Reported ${formatDateTime(field(a, "created_at"))}`}
        </p>
        {field(a, "outcome") && (
          <p className="mt-2 rounded-xl bg-secondary p-3">{field(a, "outcome")}</p>
        )}
        {actions && (
          <div className="mt-3 flex flex-wrap gap-2">
            {status !== "answered" && (
              <button
                className="care-button care-button-primary"
                onClick={() => setSpec(outcome(a))}
              >
                Reply
              </button>
            )}
            {status === "saved" && !guided && (
              <button
                className="care-button care-button-quiet"
                disabled={saving}
                onClick={() => acknowledge(field(a, "id"))}
              >
                Mark as seen
              </button>
            )}
            {status === "answered" && (
              <button className="care-button care-button-quiet" onClick={() => setSpec(close(a))}>
                Close
              </button>
            )}
            {!guided && (
              <button
                className="care-button care-button-quiet"
                onClick={() => {
                  setOpenId(field(a, "patient_id"));
                  setTab("patients");
                  window.scrollTo({ top: 0 });
                }}
              >
                Open record
              </button>
            )}
          </div>
        )}
      </li>
    );
  };

  const patient = s.personas.find((p) => p.id === openId);
  return (
    <>
      <section className="py-7">
        <h1 className="text-3xl leading-tight sm:text-4xl">Who needs you first</h1>
        {mine && !guided && (
          <div className="mt-5 rounded-2xl border border-border bg-card p-4">
            <p className="text-lg">
              The team sees you as <strong className="font-semibold">{stateText(mine)}</strong>.
            </p>
            {affected > 0 ? (
              <p className="mt-1 text-muted-foreground">
                {affected} of your visits need new times. The care team can see them, so you don’t
                need to call anyone.
              </p>
            ) : (
              myVisits.length > 0 && (
                <p className="mt-1 text-muted-foreground">
                  Your visits today:{" "}
                  {myVisits.map((v) => `${clock(v.time)} ${v.name.split(" ")[0]}`).join(", ")}
                </p>
              )
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {mine.state === "available" && (
                <button
                  className="care-button care-button-primary"
                  onClick={() =>
                    setSpec(edit(mine, { state: "in_theatre", from: "11:00", until: "14:00" }))
                  }
                >
                  I’m going into theatre
                </button>
              )}
              <button className="care-button care-button-quiet" onClick={() => setSpec(edit(mine))}>
                Change
              </button>
            </div>
          </div>
        )}
        {!guided && (
          <div role="tablist" aria-label="Clinician views" className="mt-5 flex gap-2">
            {(["queue", "patients"] as const).map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                className={cn(
                  "care-button",
                  tab === t ? "care-button-primary" : "care-button-quiet",
                )}
                onClick={() => {
                  setTab(t);
                  setOpenId("");
                }}
              >
                {t === "queue" ? "Reports" : "Mothers by risk"}
              </button>
            ))}
          </div>
        )}
        {failed && (
          <p role="alert" className="mt-3 text-destructive">
            {failed}
          </p>
        )}
      </section>

      {step === AT.check && <MotherList mothers={patients} stage={stage} />}
      {tab === "queue" && (!guided || step === AT.alert) && (
        <>
          {toDecide.length > 0 && (
            <Section title={`Can this visit wait? (${toDecide.length})`}>
              <ul className="grid gap-3">
                {toDecide.map((v) => (
                  <li key={v.id} className="rounded-2xl border border-destructive/60 bg-card p-4">
                    <h3 className="font-sans text-lg font-semibold">
                      {clock(v.time)}, {v.name}
                    </h3>
                    <p className="text-muted-foreground">{v.kind}</p>
                    <p className="mt-1">{v.reason}.</p>
                    {v.see_today && v.see_today !== v.reason && <p>{v.see_today}.</p>}
                    <button
                      className="care-button care-button-primary mt-3"
                      onClick={() => setSpec(decide(v))}
                    >
                      Decide
                    </button>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          <Section title={`Waiting for a reply (${open.length})`}>
            {open.length === 0 ? (
              <EmptyNote>No reports are waiting.</EmptyNote>
            ) : (
              <ul className="grid gap-3">{open.map((a) => row(a, true))}</ul>
            )}
          </Section>
          {!guided && approvals.length > 0 && (
            <Section title="Plan changes for you to approve">
              <ul className="grid gap-3">
                {approvals.map((c) => (
                  <PlanChange key={field(c, "id")} change={c} who={name(field(c, "patient_id"))} />
                ))}
              </ul>
            </Section>
          )}
          {!guided && <PatientQuestions />}
          {!guided && <DayLog />}
          {answered.length > 0 && (
            <Section title="Answered">
              <ul className="grid gap-3">{answered.map((a) => row(a, !guided))}</ul>
            </Section>
          )}
        </>
      )}

      {!guided && tab === "patients" && !patient && (
        <>
          <div className="relative max-w-md">
            <Search
              size={18}
              className="absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              aria-label="Search patients by name"
              placeholder="Search by name"
              className="min-h-11 bg-card pl-10 text-base"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <MotherList
            mothers={patients}
            stage={stage}
            onOpen={(id) => {
              setOpenId(id);
              window.scrollTo({ top: 0 });
            }}
          />
        </>
      )}

      {!guided && tab === "patients" && patient && (
        <PatientSummary
          id={patient.id}
          name={patient.name}
          stage={stage(patient.id)}
          onBack={() => setOpenId("")}
        />
      )}
      <ActionDialog spec={spec} onClose={() => setSpec(null)} />
    </>
  );
}

/** One person's summary, plan, visits, reports and tasks. Nothing from anyone else. */
function PatientSummary({
  id,
  name,
  stage,
  onBack,
}: {
  id: string;
  name: string;
  stage: string;
  onBack: () => void;
}) {
  const { space: s, change } = useCare();
  const [spec, setSpec] = useState<ActionSpec | null>(null);
  const today = s.today || istDate(new Date());
  const pregnancy = s.pregnancies.find((p) => field(p, "patient_id") === id);
  const canRecordBirth =
    field(pregnancy ?? {}, "status") === "active" && !!field(pregnancy ?? {}, "due_date");
  const birth: ActionSpec = {
    title: "Record birth",
    description: `For ${name}. A live birth starts recovery steps, each baby’s vaccine timeline and a handover task for the coordinator. A loss stops routine steps and messages and plans a personal call.`,
    submit: "Record birth",
    fields: [
      { name: "date", label: "Date", type: "date", required: true, initial: today },
      {
        name: "type",
        label: "Type",
        type: "select",
        required: true,
        initial: "vaginal",
        options: [
          { value: "vaginal", label: "Vaginal" },
          { value: "caesarean", label: "Caesarean" },
          { value: "unspecified", label: "Not specified" },
        ],
      },
      {
        name: "outcome",
        label: "Outcome",
        type: "select",
        required: true,
        initial: "live_birth",
        options: [
          { value: "live_birth", label: "Live birth" },
          { value: "loss", label: "Loss" },
        ],
      },
      {
        name: "babies",
        label: "Number of babies",
        type: "select",
        required: true,
        initial: "1",
        options: ["1", "2", "3"].map((value) => ({ value, label: value })),
      },
    ],
    check: (v) => ((v["date"] ?? "") > today ? "Choose today or an earlier date." : undefined),
    run: (v) =>
      change({
        action: "record_birth",
        request_key: crypto.randomUUID(),
        patient_id: id,
        date: v["date"] ?? today,
        type:
          v["type"] === "caesarean"
            ? "caesarean"
            : v["type"] === "unspecified"
              ? "unspecified"
              : "vaginal",
        outcome: v["outcome"] === "loss" ? "loss" : "live_birth",
        babies: v["babies"] === "2" ? "2" : v["babies"] === "3" ? "3" : "1",
      }),
  };
  const profile = s.profiles.find((p) => field(p, "id") === id);
  const kids = s.children.filter((c) => field(c, "mother_id") === id);
  const plans = s.care_plans.filter((p) => field(p, "patient_id") === id);
  const visits = allVisits(s.appointments, s.day)
    .filter((v) => field(v, "patient_id") === id)
    .sort((a, b) => visitDay(a).localeCompare(visitDay(b)));
  const reports = sortQueue(s.queue.filter((a) => field(a, "patient_id") === id));
  const tasks = s.tasks.filter((t) => field(t, "patient_id") === id);
  const staff = (x: string) => s.personas.find((p) => p.id === x)?.name ?? "";
  return (
    <>
      <section className="border-t border-border py-7">
        <button className="care-button care-button-quiet" onClick={onBack}>
          <ArrowLeft size={16} aria-hidden="true" /> All patients
        </button>
        <h2 className="mt-4 text-3xl">{name}</h2>
        <p className="mt-2 text-lg">
          {stage}
          {field(pregnancy ?? {}, "due_date")
            ? ` · due ${formatDay(field(pregnancy ?? {}, "due_date"))} (${field(pregnancy ?? {}, "dating_status")})`
            : ""}
        </p>
        <p className="mt-1 text-muted-foreground">
          {profile && profile["has_smartphone"] === false ? "Phone-only · " : ""}
          {kids.length > 0
            ? `Children: ${kids.map((c) => field(c, "name")).join(", ")}`
            : "No children recorded"}
        </p>
        {canRecordBirth && (
          <button className="care-button care-button-primary mt-4" onClick={() => setSpec(birth)}>
            Record birth
          </button>
        )}
        <ActionDialog spec={spec} onClose={() => setSpec(null)} />
      </section>
      <ClinicalPicture id={id} name={name} />
      <Section title="Plan">
        {plans.length === 0 ? (
          <EmptyNote>No care plan. Routine steps are not running for this person.</EmptyNote>
        ) : (
          plans.map((plan) => (
            <div key={field(plan, "id")} className="mb-5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-sans text-lg font-semibold">
                  {field(plan, "child_id")
                    ? `${s.child_names[field(plan, "child_id")] ?? "Baby"}’s plan`
                    : "Mother’s plan"}
                </h3>
                {field(plan, "status") === "draft" ? (
                  <Pill tone="coral">Draft · not shown to the patient</Pill>
                ) : (
                  <Pill>Published</Pill>
                )}
              </div>
              <ul className="mt-2 divide-y divide-border">
                {sortSteps(
                  s.care_steps.filter((x) => field(x, "plan_id") === field(plan, "id")),
                ).map((x) => (
                  <li
                    key={field(x, "id")}
                    className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-2"
                  >
                    <span>
                      {field(x, "title")}
                      <span className="text-muted-foreground">
                        {" "}
                        · {formatDay(field(x, "due_end"))}
                      </span>
                    </span>
                    <span className="text-muted-foreground">
                      {STEP_LABEL[field(x, "status")] ?? field(x, "status")}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </Section>
      <Section title="Visits">
        {visits.length === 0 ? (
          <EmptyNote>No visits.</EmptyNote>
        ) : (
          <ul className="divide-y divide-border">
            {visits.map((v) => (
              <li key={field(v, "id")} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-2">
                <span>
                  {cap(field(v, "type"))}
                  {field(v, "child_id") ? ` · ${s.child_names[field(v, "child_id")] ?? ""}` : ""}
                  <span className="text-muted-foreground">
                    {" "}
                    · {formatDay(visitDay(v))}
                    {visitStatus(field(v, "status")).booked &&
                      `, ${clock(formatTime(field(v, "confirmed_for")))}`}
                  </span>
                </span>
                <span className="text-muted-foreground">
                  {visitStatus(field(v, "status")).label}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="Reports">
        {reports.length === 0 ? (
          <EmptyNote>No reports.</EmptyNote>
        ) : (
          <ul className="divide-y divide-border">
            {reports.map((a) => (
              <li key={field(a, "id")} className="py-2">
                {cap(field(a, "symptom"))} · {field(a, "severity")} ·{" "}
                {REPORT_STATUS[field(a, "status")] ?? field(a, "status")}
                <span className="text-muted-foreground">
                  {" "}
                  · {formatDateTime(field(a, "created_at"))}
                </span>
                {field(a, "outcome") && (
                  <p className="text-muted-foreground">{field(a, "outcome")}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="Tasks">
        {tasks.length === 0 ? (
          <EmptyNote>No tasks.</EmptyNote>
        ) : (
          <ul className="divide-y divide-border">
            {tasks.map((t) => (
              <li key={field(t, "id")} className="py-2">
                {field(t, "title")} · {staff(field(t, "owner_id"))}
                <span className="text-muted-foreground">
                  {" "}
                  ·{" "}
                  {field(t, "status") === "done"
                    ? "Done"
                    : `due ${formatDay(istDate(field(t, "due_at")))}`}
                  {field(t, "outcome") ? ` · ${field(t, "outcome")}` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
