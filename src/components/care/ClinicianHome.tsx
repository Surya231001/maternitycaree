import { useState } from "react";
import { ArrowLeft, Search } from "lucide-react";
import { field } from "@/domain/care-foundation";
import {
  REPORT_STATUS,
  STEP_LABEL,
  formatDateTime,
  formatDay,
  isPastDue,
  isUnanswered,
  istDate,
  sortQueue,
  sortSteps,
  stageLabel,
  visitDay,
  visitStatus,
  waitingLabel,
  type CareRow,
} from "@/domain/care-view";
import { cn } from "@/lib/utils";
import { useCare } from "./space";
import { EmptyNote, Eyebrow, Pill, Section } from "./bits";
import { ClinicalPicture, PatientQuestions, PlanChange, ReportEvidence } from "./ClinicalPicture";
import { ActionDialog, type ActionSpec } from "./ActionDialog";
import { Input } from "@/components/ui/input";

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const URGENCY: Record<string, string> = {
  urgent: "Urgent",
  same_day: "Same day",
  routine: "Routine",
};

export function ClinicianHome() {
  const { space: s, change, saving } = useCare();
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
  const open = queue.filter(isUnanswered);
  const answered = queue.filter((a) => field(a, "status") === "answered");
  const closed = queue.filter((a) => field(a, "status") === "closed");
  const approvals = s.plan_changes.filter(
    (c) => field(c, "status") === "proposed" && field(c, "proposed_by") !== s.activeId,
  );
  const patients = s.personas
    .filter((p) => p.role === "patient" && s.assigned_ids.includes(p.id))
    .filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()));

  const outcome = (a: CareRow): ActionSpec => ({
    title: "Record outcome",
    description: `${name(field(a, "patient_id"))} sees this reply and the status Answered.`,
    submit: "Save outcome",
    fields: [
      { name: "text", label: "Outcome for the patient", type: "textarea", required: true },
      { name: "follow_up", label: "Follow-up for the coordinator", type: "text" },
      { name: "date", label: "Follow-up due", type: "date", initial: today, min: today },
    ],
    check: (v) => (v["follow_up"]?.trim() && !v["date"] ? "Choose a follow-up date." : undefined),
    run: (v) =>
      change({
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
      }),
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
          urgent && status !== "closed" ? "border-destructive/60" : "border-border",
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
          <Pill tone={status === "saved" ? "quiet" : "teal"}>
            {REPORT_STATUS[status] ?? status}
          </Pill>
          {overdue && <Pill tone="coral">Overdue</Pill>}
          {a["moved"] === true && <Pill tone="coral">Moved to {name(field(a, "owner_id"))}</Pill>}
        </div>
        <p className="mt-2 text-lg">
          {cap(field(a, "symptom"))} · {field(a, "severity")}
          {field(a, "child_id") ? ` · ${s.child_names[field(a, "child_id")] ?? ""}` : ""}
        </p>
        {field(a, "note") && <p className="mt-1 text-muted-foreground">“{field(a, "note")}”</p>}
        {status !== "closed" && <ReportEvidence alert={a} />}
        <p className="mt-2 text-sm text-muted-foreground">
          {["saved", "seen"].includes(status) ? "Waiting " : "Reported "}
          {["saved", "seen"].includes(status)
            ? waitingLabel(field(a, "created_at"), now)
            : formatDateTime(field(a, "created_at"))}{" "}
          · Owner {name(field(a, "owner_id"))}
        </p>
        {field(a, "outcome") && (
          <p className="mt-2 rounded-xl bg-secondary p-3">{field(a, "outcome")}</p>
        )}
        {actions && (
          <div className="mt-3 flex flex-wrap gap-2">
            {status === "saved" && (
              <button
                className="care-button care-button-primary"
                disabled={saving}
                onClick={() => acknowledge(field(a, "id"))}
              >
                Acknowledge
              </button>
            )}
            {status !== "answered" && (
              <button className="care-button care-button-quiet" onClick={() => setSpec(outcome(a))}>
                Record outcome
              </button>
            )}
            <button className="care-button care-button-quiet" onClick={() => setSpec(close(a))}>
              Close with reason
            </button>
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
          </div>
        )}
      </li>
    );
  };

  const patient = s.personas.find((p) => p.id === openId);
  return (
    <>
      <section className="py-7">
        <Eyebrow>Clinician · {name(s.activeId)}</Eyebrow>
        <h1 className="mt-3 text-3xl leading-tight sm:text-4xl">Who needs you first</h1>
        <div role="tablist" aria-label="Clinician views" className="mt-5 flex gap-2">
          {(["queue", "patients"] as const).map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              className={cn("care-button", tab === t ? "care-button-primary" : "care-button-quiet")}
              onClick={() => {
                setTab(t);
                setOpenId("");
              }}
            >
              {t === "queue" ? `Queue (${open.length})` : "Patients"}
            </button>
          ))}
        </div>
        {failed && (
          <p role="alert" className="mt-3 text-destructive">
            {failed}
          </p>
        )}
      </section>

      {tab === "queue" && (
        <>
          <Section title="Waiting for a response">
            {open.length === 0 ? (
              <EmptyNote>No reports are waiting.</EmptyNote>
            ) : (
              <ul className="grid gap-3">{open.map((a) => row(a, true))}</ul>
            )}
          </Section>
          {approvals.length > 0 && (
            <Section title="Plan changes for you to approve">
              <ul className="grid gap-3">
                {approvals.map((c) => (
                  <PlanChange key={field(c, "id")} change={c} who={name(field(c, "patient_id"))} />
                ))}
              </ul>
            </Section>
          )}
          <PatientQuestions />
          {answered.length > 0 && (
            <Section title="Answered">
              <ul className="grid gap-3">{answered.map((a) => row(a, true))}</ul>
            </Section>
          )}
          {closed.length > 0 && (
            <Section title="Closed">
              <ul className="grid gap-3">{closed.map((a) => row(a, false))}</ul>
            </Section>
          )}
        </>
      )}

      {tab === "patients" && !patient && (
        <Section title="Your patients">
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
          {patients.length === 0 ? (
            <div className="mt-4">
              <EmptyNote>No assigned patient matches that name.</EmptyNote>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-border">
              {patients.map((p) => (
                <li key={p.id}>
                  <button
                    className="grid min-h-14 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3 text-left hover:bg-secondary/60"
                    onClick={() => setOpenId(p.id)}
                  >
                    <span className="text-lg font-semibold">{p.name}</span>
                    <span className="text-muted-foreground">{stage(p.id)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}

      {tab === "patients" && patient && (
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
  const visits = s.appointments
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
                  <span className="text-muted-foreground"> · {formatDay(visitDay(v))}</span>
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
