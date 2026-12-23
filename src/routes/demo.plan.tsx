import { useState, type FormEvent } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { CalendarPlus } from "lucide-react";
import { field, template } from "@/domain/care-foundation";
import {
  VISIT_TYPES,
  addDays,
  allVisits,
  formatDay,
  istDate,
  sortSteps,
  type CareRow,
  visitDateProblem,
  visitDay,
} from "@/domain/care-view";
import { demoHead } from "@/lib/demo-head";
import { PatientOnly } from "@/components/care/PatientOnly";
import { SAVE_ERROR, useCare } from "@/components/care/space";
import { EmptyNote, Section, StepItem, VisitItem } from "@/components/care/bits";
import { BookVisit, canChange } from "@/components/care/BookVisit";
import { ActionDialog, type ActionSpec } from "@/components/care/ActionDialog";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/demo/plan")({
  head: demoHead("Your plan", "Your care steps, why each one matters, and your visits."),
  component: () => (
    <PatientOnly>
      <Plan />
    </PatientOnly>
  ),
});

/** Finished steps are a record, not a task, so they stay folded. */
function DoneSteps({ steps, today }: { steps: CareRow[]; today: string }) {
  if (steps.length === 0) return null;
  return (
    <details className="mt-5">
      <summary className="min-h-11 cursor-pointer py-2.5 font-semibold text-primary">
        Done ({steps.length})
      </summary>
      <ol className="mt-3">
        {steps.map((x) => (
          <StepItem key={field(x, "id")} step={x} today={today} />
        ))}
      </ol>
    </details>
  );
}

function Plan() {
  const { space: s, change, saving } = useCare();
  const today = s.today || istDate(new Date());
  const [open, setOpen] = useState(false);
  const [booking, setBooking] = useState<CareRow | "new" | null>(null);
  const [spec, setSpec] = useState<ActionSpec | null>(null);
  const [key, setKey] = useState("");
  const [type, setType] = useState<string>(VISIT_TYPES[0].value);
  const [who, setWho] = useState("");
  const [day, setDay] = useState("");
  const [problem, setProblem] = useState("");
  const [notice, setNotice] = useState("");
  const [failed, setFailed] = useState("");

  const pregnancy = s.pregnancies.find((p) => field(p, "patient_id") === s.activeId);
  const loss = pregnancy ? field(pregnancy, "status") === "loss" : false;
  const provisional = pregnancy ? field(pregnancy, "dating_status") === "provisional" : false;
  const childName = (id: string) => {
    const child = s.children.find((c) => field(c, "id") === id);
    return child ? field(child, "name") : "";
  };
  const visits = allVisits(s.appointments, s.day).sort((a, b) =>
    visitDay(b).localeCompare(visitDay(a)),
  );
  const active = visits.filter((v) =>
    ["confirmed", "arrived", "changing", "requested", "sent_to_scheduling"].includes(
      field(v, "status"),
    ),
  );
  const past = visits.filter((v) => !active.includes(v));

  const start = () => {
    // One key per opened form, so a double tap creates one request.
    setKey(crypto.randomUUID());
    setWho(field(s.children[0] ?? {}, "id"));
    setDay("");
    setProblem("");
    setFailed("");
    setOpen(true);
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const issue = visitDateProblem(day, today);
    setProblem(issue ?? "");
    if (issue) return;
    setFailed("");
    try {
      await change({
        action: "request_visit",
        request_key: key,
        type: type === "follow-up" ? "follow-up" : "routine visit",
        date: day,
        ...(who ? { child_id: who } : {}),
      });
      setOpen(false);
      setNotice(template(s, "requested").title + " " + template(s, "requested").body);
    } catch {
      setFailed(SAVE_ERROR);
    }
  };
  const cancel = async (id: string) => {
    setNotice("");
    setFailed("");
    try {
      await change({ action: "cancel_visit", id });
      setNotice("Your request is cancelled.");
    } catch {
      setFailed(SAVE_ERROR);
    }
  };

  const drop = (v: CareRow): ActionSpec => ({
    title: "Cancel this visit?",
    description: `${formatDay(visitDay(v))}. Your care team will call you, so your care isn’t missed.`,
    submit: "Cancel my visit",
    fields: [
      {
        name: "text",
        label: "Why?",
        type: "select",
        required: true,
        options: [
          "I can’t come that day",
          "I feel well",
          "I’ll go to another hospital",
          "Something else",
        ].map((value) => ({ value, label: value })),
      },
    ],
    run: async (x) => {
      await change({ action: "drop_visit", id: field(v, "id"), text: x["text"] ?? "" });
      setNotice("Your visit is cancelled. Your care team will call you.");
    },
  });
  if (loss) {
    const text = template(s, "loss");
    return (
      <section className="py-7">
        <h1 className="text-3xl leading-tight sm:text-4xl">{text.title}</h1>
        <p className="mt-4 text-lg">{text.body}</p>
      </section>
    );
  }
  return (
    <>
      <section className="py-7">
        <h1 className="text-3xl leading-tight sm:text-4xl">Your plan</h1>
        <p className="mt-3 text-lg text-muted-foreground">What’s next, when, and why it matters.</p>
        {s.plan_changes.map((c) => (
          <p key={field(c, "id")} className="mt-4 rounded-2xl bg-accent p-4 text-accent-foreground">
            <span className="font-semibold">Your plan has changed. </span>
            {field(c, "patient_text")}
          </p>
        ))}
      </section>

      {s.care_plans.length === 0 && (
        <EmptyNote>
          {provisional
            ? "Your plan isn’t ready yet. It appears here once your care team confirms your due date."
            : "Your care team hasn’t published a plan yet."}
        </EmptyNote>
      )}
      {s.care_plans.map((plan) => {
        const steps = sortSteps(
          s.care_steps.filter((x) => field(x, "plan_id") === field(plan, "id")),
        );
        const child = childName(field(plan, "child_id"));
        return (
          <Section key={field(plan, "id")} title={child ? `${child}’s steps` : "Your steps"}>
            <ol>
              {steps
                .filter((x) => field(x, "status") !== "done")
                .map((x) => (
                  <StepItem key={field(x, "id")} step={x} today={today} />
                ))}
            </ol>
            <DoneSteps steps={steps.filter((x) => field(x, "status") === "done")} today={today} />
          </Section>
        );
      })}

      <Section title="Visits">
        <p role="status" className="min-h-6 font-semibold text-primary">
          {notice}
        </p>
        {failed && !open && (
          <p role="alert" className="text-destructive">
            {failed}
          </p>
        )}
        {visits.length === 0 ? (
          <EmptyNote>You have no visits yet.</EmptyNote>
        ) : (
          <ul className="divide-y divide-border">
            {[...active]
              .reverse()
              .concat(past)
              .map((v) => (
                <VisitItem
                  key={field(v, "id")}
                  visit={v}
                  {...(childName(field(v, "child_id"))
                    ? { who: childName(field(v, "child_id")) }
                    : {})}
                  {...(field(v, "child_id") && field(v, "status") === "requested"
                    ? {
                        action: (
                          <button
                            className="care-button care-button-quiet"
                            disabled={saving}
                            onClick={() => cancel(field(v, "id"))}
                          >
                            Cancel request
                          </button>
                        ),
                      }
                    : v["on_board"] && ["confirmed", "changing"].includes(field(v, "status"))
                      ? {
                          action: (
                            <Link to="/demo" search={{}} className="care-button care-button-quiet">
                              See or change it on Today
                            </Link>
                          ),
                        }
                      : canChange(v, today)
                        ? {
                            action: (
                              <div className="flex flex-wrap gap-2">
                                <button
                                  className="care-button care-button-quiet"
                                  onClick={() => setBooking(v)}
                                >
                                  {field(v, "confirmed_for") ? "Change time" : "Choose a time"}
                                </button>
                                <button
                                  className="care-button care-button-quiet"
                                  onClick={() => setSpec(drop(v))}
                                >
                                  Cancel visit
                                </button>
                              </div>
                            ),
                          }
                        : {})}
                />
              ))}
          </ul>
        )}
        <div className="mt-5 flex flex-wrap gap-2">
          <button className="care-button care-button-primary" onClick={() => setBooking("new")}>
            <CalendarPlus size={18} aria-hidden="true" /> Book a visit
          </button>
          {s.children.length > 0 && (
            <button className="care-button care-button-quiet" onClick={start}>
              Ask for a visit for your baby
            </button>
          )}
        </div>
      </Section>

      {booking && (
        <BookVisit
          visit={booking === "new" ? undefined : booking}
          onClose={() => setBooking(null)}
          onDone={setNotice}
        />
      )}
      <ActionDialog spec={spec} onClose={() => setSpec(null)} />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] rounded-2xl sm:max-w-md">
          <DialogTitle>Ask for a visit for your baby</DialogTitle>
          <DialogDescription>
            Your coordinator confirms the day and time. A request is not a booking.
          </DialogDescription>
          <form onSubmit={submit} className="grid gap-4" noValidate>
            {s.children.length > 0 && (
              <div className="grid gap-2">
                <Label id="visit-who">Who is it for?</Label>
                <Select value={who} onValueChange={setWho}>
                  <SelectTrigger aria-labelledby="visit-who" className="min-h-11 w-full text-base">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {s.children.map((c) => (
                      <SelectItem key={field(c, "id")} value={field(c, "id")}>
                        {field(c, "name")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="grid gap-2">
              <Label id="visit-type">What is it for?</Label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger aria-labelledby="visit-type" className="min-h-11 w-full text-base">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {VISIT_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="visit-day">Day you would like</Label>
              <Input
                id="visit-day"
                type="date"
                className="min-h-11 text-base"
                min={addDays(today, 1)}
                max={addDays(today, 180)}
                value={day}
                onChange={(e) => {
                  setDay(e.target.value);
                  setProblem("");
                }}
                aria-invalid={problem ? true : undefined}
                aria-describedby="visit-day-help"
              />
              <p id="visit-day-help" className="text-sm text-muted-foreground">
                {field(s.clinic, "opening_days")}, {field(s.clinic, "opening_time").slice(0, 5)} to{" "}
                {field(s.clinic, "closing_time").slice(0, 5)}.
              </p>
              {problem && (
                <p role="alert" className="text-destructive">
                  {problem}
                </p>
              )}
            </div>
            {failed && (
              <p role="alert" className="text-destructive">
                {failed}
              </p>
            )}
            <button type="submit" className="care-button care-button-primary" disabled={saving}>
              {saving ? "Saving…" : "Send request"}
            </button>
            <button
              type="button"
              className="care-button care-button-quiet"
              onClick={() => setOpen(false)}
            >
              Not now
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
