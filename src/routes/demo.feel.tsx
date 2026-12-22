import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { field } from "@/domain/care-foundation";
import {
  GUIDANCE,
  higherUrgency,
  isSelfHarm,
  urgencyFor,
  type CareRow,
  type Urgency,
} from "@/domain/care-view";
import {
  asksBloodPressure,
  bloodPressureProblem,
  checkUrgency,
  questionsFor,
  type Answer,
  type BloodPressure,
} from "@/domain/care-health";
import { isPregnant } from "@/components/care/HealthRecord";
import { PressureFields } from "@/components/care/PressureFields";
import { demoHead } from "@/lib/demo-head";
import { AT, FARAH, setStory, useStory } from "@/lib/story";
import { cn } from "@/lib/utils";
import { PatientOnly } from "@/components/care/PatientOnly";
import { useCare } from "@/components/care/space";
import { CareHelp } from "@/components/CareHelp";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/demo/feel")({
  head: demoHead("What feels wrong?", "Say what you notice and see what to do next."),
  component: () => (
    <PatientOnly>
      <Feel />
    </PatientOnly>
  ),
});

const pad = (n: number) => String(n).padStart(2, "0");
const localNow = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
type Sent = "sending" | "saved" | "offline";
type Details = { answers: Record<string, Answer>; pressure?: BloodPressure | undefined };
const NO_DETAILS: Details = { answers: {} };

function Feel() {
  const { space: s, change } = useCare();
  const story = useStory();
  const guided = story !== null && s.activeId === "farah";
  const [who, setWho] = useState("me");
  const [symptom, setSymptom] = useState<string>(guided ? FARAH.symptom : "");
  const [severity, setSeverity] = useState<string>(guided ? FARAH.severity : "");
  const [started, setStarted] = useState(localNow);
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState("");
  const [key] = useState(() => crypto.randomUUID());
  const [result, setResult] = useState<{
    urgency: Urgency;
    symptomId: string;
    selfHarm: boolean;
  } | null>(null);
  const [asking, setAsking] = useState(guided);
  const [details, setDetails] = useState<Details>(NO_DETAILS);
  const [answered, setAnswered] = useState(false);
  const [sent, setSent] = useState<Sent>("sending");
  // The story’s second step describes the result, so a reload without one goes back to the form.
  useEffect(() => {
    if (!guided) return;
    if (!result) setStory(AT.questions);
  }, [guided, result]);
  const list = s.symptoms.filter((x) =>
    who === "me" ? x.population !== "newborn" : x.population !== "mother",
  );
  const owner = s.care_team.find((m) => field(m, "assignment_role") === "owner");

  const pregnant = isPregnant(s, s.activeId);
  const questions = who === "me" ? questionsFor(s.symptom_questions, symptom, pregnant) : [];
  const wantsPressure = who === "me" && asksBloodPressure(symptom);
  const hasMore = questions.length > 0 || wantsPressure;

  const save = async (extra: Details) => {
    setSent("sending");
    try {
      const fresh = await change({
        action: "report_check",
        request_key: key,
        symptom,
        severity: severity as "mild" | "moderate" | "severe",
        started_at: new Date(started).toISOString(),
        ...(note.trim() ? { note: note.trim() } : {}),
        ...(who !== "me" ? { child_id: who } : {}),
        answers: extra.answers,
        ...(extra.pressure ?? {}),
      });
      // The server's rules are the record; show whichever urgency is higher.
      const stored = fresh.my_reports.find((r) => field(r, "id") === `report-${key}`);
      const serverUrgency = stored ? (field(stored, "urgency") as Urgency) : undefined;
      if (serverUrgency)
        setResult((r) => (r ? { ...r, urgency: higherUrgency(r.urgency, serverUrgency) } : r));
      setSent("saved");
    } catch {
      // Kept in memory only. Guidance is already on screen.
      setSent("offline");
    }
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const chosen = s.symptoms.find((x) => x.id === symptom);
    if (!chosen) return setProblem("Choose what you are feeling.");
    if (!severity) return setProblem("Choose how strong it is.");
    const at = new Date(started);
    if (Number.isNaN(at.getTime()) || at.getTime() > Date.now() + 60_000)
      return setProblem("Choose when it started. It can’t be in the future.");
    setProblem("");
    // An urgent symptom gets its advice and is sent at once; questions wait until after.
    if (urgencyFor(chosen.rules, severity) === "urgent" || !hasMore) finish(NO_DETAILS);
    else {
      setAsking(true);
      window.scrollTo({ top: 0 });
    }
  };
  /** Guidance first, from the rules already in the page. Saving happens after. */
  const finish = (extra: Details) => {
    const chosen = s.symptoms.find((x) => x.id === symptom);
    if (!chosen) return;
    const decided = checkUrgency({
      base: urgencyFor(chosen.rules, severity),
      symptom,
      questions,
      answers: extra.answers,
      pressure: extra.pressure,
      rules: s.reading_rules,
      pregnant,
    });
    setDetails(extra);
    setAnswered(Object.keys(extra.answers).length > 0 || !!extra.pressure);
    setAsking(false);
    setResult({ ...decided, symptomId: chosen.id });
    if (guided) setStory(AT.result);
    window.scrollTo({ top: 0 });
    void save(extra);
  };

  if (result) {
    const g = GUIDANCE[result.urgency];
    const urgent = result.urgency === "urgent";
    return (
      <section className="py-7">
        <div
          role="alert"
          className={cn(
            "rounded-2xl p-6",
            urgent ? "bg-destructive text-destructive-foreground" : "bg-secondary",
          )}
        >
          <h1 className="text-3xl leading-tight sm:text-4xl">{g.title}</h1>
          <p className="mt-3 text-xl">{g.body}</p>
        </div>
        {(isSelfHarm(result.symptomId) || result.selfHarm) && (
          <div className="mt-4 rounded-2xl border border-destructive p-6">
            <h2 className="text-2xl">{GUIDANCE.self_harm.title}</h2>
            <p className="mt-2 text-lg">{GUIDANCE.self_harm.body}</p>
          </div>
        )}
        <div className="mt-5">
          <CareHelp />
        </div>
        <div role="status" className="mt-6 border-t border-border pt-5">
          {sent === "sending" && <p>Sending your report…</p>}
          {sent === "saved" && (
            <>
              <p className="text-lg font-semibold">
                {owner ? `Sent to ${field(owner, "name")}.` : "Sent to your care team."}
              </p>
              <p className="text-muted-foreground">You’ll see the reply on Today.</p>
            </>
          )}
          {sent === "offline" && (
            <>
              <p className="text-lg font-semibold">{GUIDANCE.offline.title}</p>
              <p>{GUIDANCE.offline.body}</p>
              <button
                className="care-button care-button-quiet mt-3"
                onClick={() => void save(details)}
              >
                Try sending again
              </button>
            </>
          )}
        </div>
        {urgent && hasMore && !answered && sent !== "sending" && (
          <div className="mt-6 rounded-2xl border border-border bg-card p-5">
            <h2 className="text-2xl">While help is on the way</h2>
            <p className="mt-2 text-muted-foreground">
              If you can, answer these for your doctor. Don’t delay going for care.
            </p>
            <MoreQuestions
              questions={questions}
              wantsPressure={wantsPressure}
              submitLabel="Send to my doctor"
              onDone={finish}
            />
          </div>
        )}
        {!guided && (
          <Link to="/demo" search={{}} className="care-button care-button-quiet mt-6">
            Back to Today
          </Link>
        )}
      </section>
    );
  }

  if (asking)
    return (
      <section className="max-w-2xl py-7">
        <h1 className="text-3xl leading-tight sm:text-4xl">A few quick questions</h1>
        <p className="mt-3 text-lg text-muted-foreground">
          These help decide how soon you need care.
        </p>
        <MoreQuestions
          questions={questions}
          wantsPressure={wantsPressure}
          submitLabel="See what to do"
          needAll
          {...(guided ? { filled: FARAH } : {})}
          onDone={finish}
        />
        {!guided && (
          <button
            className="care-button care-button-quiet mt-3"
            onClick={() => {
              setProblem("");
              setAsking(false);
            }}
          >
            Go back
          </button>
        )}
      </section>
    );

  return (
    <section className="max-w-2xl py-7">
      <h1 className="text-3xl leading-tight sm:text-4xl">What feels wrong?</h1>
      <p className="mt-3 text-lg text-muted-foreground">
        You’ll see what to do straight away, and your doctor will see it too.
      </p>
      <form onSubmit={submit} className="mt-6 grid gap-5" noValidate>
        {s.children.length > 0 && (
          <div className="grid gap-2">
            <Label id="feel-who" className="text-base">
              Who is this about?
            </Label>
            <Select
              value={who}
              onValueChange={(v) => {
                setWho(v);
                setSymptom("");
              }}
            >
              <SelectTrigger
                aria-labelledby="feel-who"
                className="min-h-11 w-full bg-card text-base"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="me">Me</SelectItem>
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
          <Label id="feel-symptom" className="text-base">
            What are you noticing?
          </Label>
          <Select value={symptom} onValueChange={setSymptom}>
            <SelectTrigger
              aria-labelledby="feel-symptom"
              className="min-h-11 w-full bg-card text-base"
            >
              <SelectValue placeholder="Choose one" />
            </SelectTrigger>
            <SelectContent>
              {list.map((x) => (
                <SelectItem key={x.id} value={x.id}>
                  {x.label.charAt(0).toUpperCase() + x.label.slice(1)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-2">
          <Label id="feel-severity" className="text-base">
            How strong is it?
          </Label>
          <div role="radiogroup" aria-labelledby="feel-severity" className="grid grid-cols-3 gap-2">
            {["mild", "moderate", "severe"].map((v) => (
              <Choice
                key={v}
                name="severity"
                value={v}
                label={v.charAt(0).toUpperCase() + v.slice(1)}
                checked={severity === v}
                onChoose={() => setSeverity(v)}
              />
            ))}
          </div>
        </div>
        <details>
          <summary className="cursor-pointer py-2 font-semibold text-primary">
            Add when it started or a note
          </summary>
          <div className="mt-3 grid gap-5">
            <div className="grid gap-2">
              <Label htmlFor="feel-start" className="text-base">
                When did it start?
              </Label>
              <Input
                id="feel-start"
                type="datetime-local"
                className="min-h-11 bg-card text-base"
                max={localNow()}
                value={started}
                onChange={(e) => setStarted(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="feel-note" className="text-base">
                Anything to add? (optional)
              </Label>
              <Textarea
                id="feel-note"
                rows={3}
                maxLength={500}
                className="bg-card text-base"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </div>
        </details>
        {problem && (
          <p role="alert" className="text-destructive">
            {problem}
          </p>
        )}
        <div>
          <button type="submit" className="care-button care-button-primary min-h-14 px-7 text-lg">
            {hasMore ? "Continue" : "See what to do"}
          </button>
        </div>
      </form>
    </section>
  );
}

/** One large tap target. Every single-choice answer on this page looks the same. */
function Choice({
  name,
  value,
  label,
  checked,
  onChoose,
}: {
  name: string;
  value: string;
  label: string;
  checked: boolean;
  onChoose: () => void;
}) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-border bg-card px-2 text-center font-semibold has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={onChoose}
        className="sr-only"
      />
      {label}
    </label>
  );
}

function MoreQuestions({
  questions,
  wantsPressure,
  submitLabel,
  needAll = false,
  filled,
  onDone,
}: {
  questions: CareRow[];
  wantsPressure: boolean;
  submitLabel: string;
  needAll?: boolean;
  /** Answers already known, used by the guided story. */
  filled?: { answers: Record<string, Answer>; systolic: string; diastolic: string };
  onDone: (details: Details) => void;
}) {
  const [answers, setAnswers] = useState<Record<string, Answer>>(filled?.answers ?? {});
  const [systolic, setSystolic] = useState(filled?.systolic ?? "");
  const [diastolic, setDiastolic] = useState(filled?.diastolic ?? "");
  const [problem, setProblem] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (needAll && questions.some((q) => !answers[field(q, "id")]))
      return setProblem("Answer each question. Choose Not sure if you don’t know.");
    const measured = systolic || diastolic;
    const issue = measured ? bloodPressureProblem(systolic, diastolic) : undefined;
    if (issue) return setProblem(issue);
    if (!needAll && !measured && Object.keys(answers).length === 0)
      return setProblem("Answer at least one question, or go for care now.");
    onDone({
      answers,
      ...(measured
        ? { pressure: { systolic: Number(systolic), diastolic: Number(diastolic) } }
        : {}),
    });
  };
  return (
    <form onSubmit={submit} className="mt-6 grid gap-6" noValidate>
      {questions.map((q) => {
        const id = field(q, "id");
        return (
          <fieldset key={id}>
            <legend className="text-lg font-semibold">{field(q, "question")}</legend>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(
                [
                  ["yes", "Yes"],
                  ["no", "No"],
                  ["unsure", "Not sure"],
                ] as const
              ).map(([value, label]) => (
                <Choice
                  key={value}
                  name={id}
                  value={value}
                  label={label}
                  checked={answers[id] === value}
                  onChoose={() => setAnswers((a) => ({ ...a, [id]: value }))}
                />
              ))}
            </div>
          </fieldset>
        );
      })}
      {wantsPressure && (
        <fieldset>
          <legend className="text-lg font-semibold">
            Have you measured your blood pressure today? (optional)
          </legend>
          <div className="mt-2">
            <PressureFields
              systolic={systolic}
              diastolic={diastolic}
              onSystolic={setSystolic}
              onDiastolic={setDiastolic}
            />
          </div>
        </fieldset>
      )}
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
      <div>
        <button type="submit" className="care-button care-button-primary min-h-14 px-7 text-lg">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
