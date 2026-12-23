import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check } from "lucide-react";
import { field } from "@/domain/care-foundation";
import {
  GUIDANCE,
  higherUrgency,
  isSelfHarm,
  type CareRow,
  type Urgency,
} from "@/domain/care-view";
import {
  asksBloodPressure,
  bloodPressureProblem,
  checkUrgency,
  questionsForAll,
  type Answer,
  type BloodPressure,
} from "@/domain/care-health";
import {
  GROUPS,
  OTHER,
  alwaysUrgent,
  choicesFor,
  feelingsInWords,
  highest,
  rankFeelings,
  say,
  takeWords,
} from "@/domain/feelings";
import { readMyWords } from "@/lib/care-space.functions";
import { clock, seenToday } from "@/domain/ops";
import { AT, useStory } from "@/lib/story";
import { BookVisit } from "@/components/care/BookVisit";
import { isPregnant } from "@/components/care/HealthRecord";
import { PressureFields } from "@/components/care/PressureFields";
import { demoHead } from "@/lib/demo-head";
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
  validateSearch: (search: Record<string, unknown>): { about?: "mind" } =>
    search["about"] === "mind" ? { about: "mind" } : {},
  head: demoHead("How do you feel?", "Say what you notice and see what to do next."),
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

/** The one mother the story follows, in her own words. */
const EXAMPLE = "Since yesterday I feel dizzy and very tired";
const groupsOf = (ids: string[]) =>
  GROUPS.filter((g) => g.codes.some((c) => ids.includes(c))).map((g) => g.id);
const STRENGTH = [
  ["mild", "A little"],
  ["moderate", "A lot"],
  ["severe", "I can’t bear it"],
] as const;

function Feel() {
  const { space: s, change } = useCare();
  const { about } = Route.useSearch();
  const guided = useStory() === AT.home;
  const today = s.day.visits.find(
    (v) => v.patient_id === s.activeId && v.state !== "arrived" && seenToday(s.day, v),
  );
  const understand = useServerFn(readMyWords);
  const pregnant = isPregnant(s, s.activeId);
  const [who, setWho] = useState("me");
  const list = choicesFor(s.symptoms, who === "me" ? "me" : "newborn", pregnant);
  const [words, setWords] = useState(() => (guided ? EXAMPLE : takeWords()));
  const [ticked, setTicked] = useState<string[]>(() => feelingsInWords(words, list));
  // A group opens by itself when her words ticked something inside it.
  const [opened, setOpened] = useState<string[]>(() => [
    ...groupsOf(ticked),
    ...(about === "mind" ? ["mind"] : []),
  ]);
  const [read, setRead] = useState(words);
  const [reading, setReading] = useState(false);
  const [heard, setHeard] = useState("");
  const [severity, setSeverity] = useState(guided ? "moderate" : "");
  const [started, setStarted] = useState(localNow);
  const [problem, setProblem] = useState("");
  const [key] = useState(() => crypto.randomUUID());
  const [result, setResult] = useState<{ urgency: Urgency; selfHarm: boolean } | null>(null);
  const [asking, setAsking] = useState(false);
  const [details, setDetails] = useState<Details>(NO_DETAILS);
  const [answered, setAnswered] = useState(false);
  const [booking, setBooking] = useState(false);
  const [booked, setBooked] = useState("");
  const [sent, setSent] = useState<Sent>("sending");
  const owner = s.care_team.find((m) => field(m, "assignment_role") === "owner");

  const chosen = list.filter((x) => ticked.includes(x.id));
  const ranked = rankFeelings(chosen, severity);
  // The most urgent thing leads the report. Everything else travels with it.
  const main = ranked[0]?.id ?? "";
  const also = ranked.slice(1).map((x) => x.id);
  const questions =
    who === "me" ? questionsForAll(s.symptom_questions, [main, ...also], pregnant) : [];
  const wantsPressure = who === "me" && ticked.some(asksBloodPressure);
  const hasMore = questions.length > 0 || wantsPressure;
  const emergency = chosen.some(alwaysUrgent);
  const toggle = (id: string) => {
    setProblem("");
    setTicked((all) => (all.includes(id) ? all.filter((x) => x !== id) : [...all, id]));
  };

  /** Her words become ticks. Fixed word lists first, AI only when they find nothing. */
  const readWords = async (): Promise<string[]> => {
    const text = words.trim();
    setRead(words);
    let found = feelingsInWords(text, list);
    if (found.length === 0) {
      setReading(true);
      try {
        found = (
          await understand({ data: { words: text.slice(0, 300), newborn: who !== "me" } })
        ).filter((id) => list.some((x) => x.id === id));
      } catch {
        found = [];
      }
      setReading(false);
    }
    const added = (found.length > 0 ? found : [OTHER]).filter((id) => !ticked.includes(id));
    setTicked((all) => [...new Set([...all, ...added])]);
    setOpened((all) => [...new Set([...all, ...groupsOf(added)])]);
    setHeard(
      found.length > 0
        ? "We ticked what we understood. Change anything that’s wrong."
        : "Your doctor will read your words. Tick anything below that fits too.",
    );
    return added;
  };

  const save = async (extra: Details) => {
    setSent("sending");
    try {
      const fresh = await change({
        action: "report_check",
        request_key: key,
        symptom: main,
        ...(also.length > 0 ? { also: also.slice(0, 12) } : {}),
        severity: severity as "mild" | "moderate" | "severe",
        started_at: new Date(started).toISOString(),
        ...(words.trim() ? { note: words.trim() } : {}),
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
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (reading) return;
    // New words are always shown back to her as ticks before anything is sent.
    if (words.trim() && words !== read) {
      const added = await readWords();
      if (added.length > 0) return;
    }
    if (chosen.length === 0) return setProblem("Tick what you notice, or write it in your words.");
    if (!severity) return setProblem("Choose how much it troubles you.");
    const at = new Date(started);
    if (Number.isNaN(at.getTime()) || at.getTime() > Date.now() + 60_000)
      return setProblem("Choose when it started. It can’t be in the future.");
    setProblem("");
    // An urgent symptom gets its advice and is sent at once; questions wait until after.
    if (highest(ranked) === "urgent" || !hasMore) finish(NO_DETAILS);
    else {
      setAsking(true);
      window.scrollTo({ top: 0 });
    }
  };
  /** Guidance first, from the rules already in the page. Saving happens after. */
  const finish = (extra: Details) => {
    const decided = checkUrgency({
      base: highest(ranked),
      symptom: main,
      also,
      questions,
      answers: extra.answers,
      pressure: extra.pressure,
      rules: s.reading_rules,
      pregnant,
    });
    setDetails(extra);
    setAnswered(Object.keys(extra.answers).length > 0 || !!extra.pressure);
    setAsking(false);
    setResult(decided);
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
          {result.urgency === "same_day" && today && (
            <p className="mt-3 text-xl">
              Your visit today is at {clock(today.time)}. Don’t miss it.
            </p>
          )}
        </div>
        {(ticked.some(isSelfHarm) || result.selfHarm) && (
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
              <p className="text-muted-foreground">
                You told us: {chosen.map((x) => say(x).toLowerCase()).join(", ")}. You’ll see the
                reply on Today.
              </p>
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
          <div className="mt-6 flex flex-wrap gap-3">
            {result.urgency === "routine" && !booked && (
              <button className="care-button care-button-primary" onClick={() => setBooking(true)}>
                Book a visit to talk about it
              </button>
            )}
            <Link to="/demo" search={{}} className="care-button care-button-quiet">
              Back to Today
            </Link>
          </div>
        )}
        <p role="status" className="mt-3 font-semibold text-primary empty:hidden">
          {booked}
        </p>
        {booking && <BookVisit onClose={() => setBooking(false)} onDone={setBooked} />}
      </section>
    );
  }

  // Shown the moment something serious is ticked, before anything is asked or sent.
  const support = ticked.some(isSelfHarm) ? GUIDANCE.self_harm : GUIDANCE.urgent;
  const warning = (
    <div role="alert" className="rounded-2xl bg-destructive p-4 text-destructive-foreground">
      <strong className="block text-lg">{support.title}</strong>
      <p>{support.body} You can still send this to your doctor.</p>
    </div>
  );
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
          allNo={guided}
          onDone={finish}
        />
        <button
          className="care-button care-button-quiet mt-3"
          onClick={() => {
            setProblem("");
            setAsking(false);
          }}
        >
          Go back
        </button>
      </section>
    );

  return (
    <section className="max-w-2xl py-7">
      <h1 className="text-3xl leading-tight sm:text-4xl">How do you feel?</h1>
      <p className="mt-3 text-lg text-muted-foreground">
        You don’t need a machine or any numbers. You’ll see what to do, and your doctor will see it
        too.
      </p>
      <form onSubmit={(e) => void submit(e)} className="mt-6 grid gap-6" noValidate>
        {s.children.length > 0 && (
          <div className="grid gap-2">
            <Label id="feel-who" className="text-base">
              Who is this about?
            </Label>
            <Select
              value={who}
              onValueChange={(v) => {
                setWho(v);
                setTicked([]);
                setRead("");
                setHeard("");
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
          <Label htmlFor="feel-words" className="text-lg font-semibold">
            Say it in your own words
          </Label>
          <p className="text-muted-foreground">
            English or Hindi. The microphone on your keyboard works too.
          </p>
          <Textarea
            id="feel-words"
            rows={2}
            maxLength={500}
            placeholder="For example: mujhe chakkar aa rahe hain"
            className="bg-card text-base"
            value={words}
            onChange={(e) => setWords(e.target.value)}
          />
          {words.trim() && words !== read && (
            <button
              type="button"
              className="care-button care-button-quiet justify-self-start"
              disabled={reading}
              onClick={() => void readWords()}
            >
              {reading ? "Reading…" : "Tick it for me"}
            </button>
          )}
          <p role="status" className="font-semibold text-primary empty:hidden">
            {heard}
          </p>
          {emergency && heard && warning}
        </div>
        <fieldset className="grid min-w-0 gap-2">
          <legend className="mb-1 text-lg font-semibold">Or tick what you notice</legend>
          {who === "me" ? (
            GROUPS.map((g) => {
              const items = g.codes.flatMap((c) => list.find((x) => x.id === c) ?? []);
              const count = items.filter((x) => ticked.includes(x.id)).length;
              return items.length === 0 ? null : (
                <details
                  key={g.id}
                  open={opened.includes(g.id)}
                  onToggle={(e) => {
                    const now = e.currentTarget.open;
                    setOpened((all) => [...all.filter((x) => x !== g.id), ...(now ? [g.id] : [])]);
                  }}
                  className="rounded-2xl border border-border bg-card px-4"
                >
                  <summary className="cursor-pointer py-3 text-lg font-semibold">
                    {g.title}
                    {count > 0 && <span className="text-primary"> · {count} ticked</span>}
                  </summary>
                  <div className="flex flex-wrap gap-2 pb-4">
                    {items.map((x) => (
                      <Tick
                        key={x.id}
                        label={say(x)}
                        checked={ticked.includes(x.id)}
                        onToggle={() => toggle(x.id)}
                      />
                    ))}
                  </div>
                </details>
              );
            })
          ) : (
            <div className="flex flex-wrap gap-2">
              {list
                .filter((x) => x.id !== OTHER)
                .map((x) => (
                  <Tick
                    key={x.id}
                    label={say(x)}
                    checked={ticked.includes(x.id)}
                    onToggle={() => toggle(x.id)}
                  />
                ))}
            </div>
          )}
          <div className="mt-1">
            <Tick
              label="Something else"
              checked={ticked.includes(OTHER)}
              onToggle={() => toggle(OTHER)}
            />
          </div>
        </fieldset>
        {emergency && !heard && warning}
        {chosen.length > 0 && (
          <div className="grid gap-2">
            <Label id="feel-severity" className="text-lg font-semibold">
              How much does it trouble you?
            </Label>
            <div
              role="radiogroup"
              aria-labelledby="feel-severity"
              className="grid grid-cols-3 gap-2"
            >
              {STRENGTH.map(([value, label]) => (
                <Choice
                  key={value}
                  name="severity"
                  value={value}
                  label={label}
                  checked={severity === value}
                  onChoose={() => setSeverity(value)}
                />
              ))}
            </div>
          </div>
        )}
        <details>
          <summary className="min-h-11 cursor-pointer py-2.5 font-semibold text-primary">
            It didn’t start just now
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
          </div>
        </details>
        {problem && (
          <p role="alert" className="text-destructive">
            {problem}
          </p>
        )}
        <div>
          <button
            type="submit"
            disabled={reading}
            className="care-button care-button-primary min-h-14 px-7 text-lg"
          >
            {hasMore && !emergency ? "Continue" : "See what to do"}
          </button>
        </div>
      </form>
    </section>
  );
}

/** A symptom she can switch on or off. */
function Tick({
  label,
  checked,
  onToggle,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-border bg-background px-4 has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
      <input type="checkbox" className="sr-only" checked={checked} onChange={onToggle} />
      {checked && <Check size={16} aria-hidden="true" />}
      {label}
    </label>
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
  allNo = false,
  onDone,
}: {
  questions: CareRow[];
  wantsPressure: boolean;
  submitLabel: string;
  needAll?: boolean;
  /** The story answers No for her, so the visitor only has to look. */
  allNo?: boolean;
  onDone: (details: Details) => void;
}) {
  const [answers, setAnswers] = useState<Record<string, Answer>>(() =>
    allNo ? Object.fromEntries(questions.map((q) => [field(q, "id"), "no" as const])) : {},
  );
  const [systolic, setSystolic] = useState("");
  const [diastolic, setDiastolic] = useState("");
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
        <details>
          <summary className="min-h-11 cursor-pointer py-2.5 font-semibold text-primary">
            I have a blood pressure machine (optional)
          </summary>
          <div className="mt-2">
            <PressureFields
              systolic={systolic}
              diastolic={diastolic}
              onSystolic={setSystolic}
              onDiastolic={setDiastolic}
            />
          </div>
        </details>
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
