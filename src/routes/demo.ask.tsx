import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Send, Sparkles } from "lucide-react";
import { field } from "@/domain/care-foundation";
import { danger, topicByWords, type Understood } from "@/domain/assistant";
import {
  allVisits,
  dueLabel,
  formatDay,
  formatTime,
  istDate,
  missedSteps,
  nextStep,
  upcomingVisits,
  visitDay,
} from "@/domain/care-view";
import { KIND, kindOf, matchReading, readingText, readingsOf } from "@/domain/care-health";
import { clock } from "@/domain/ops";
import { carryWords, choicesFor, feelingsInWords, say } from "@/domain/feelings";
import { askAssistant } from "@/lib/care-space.functions";
import { demoHead } from "@/lib/demo-head";
import { AT, useStory } from "@/lib/story";
import { cn } from "@/lib/utils";
import { PatientOnly } from "@/components/care/PatientOnly";
import { SAVE_ERROR, useCare } from "@/components/care/space";
import { Section } from "@/components/care/bits";
import { isPregnant } from "@/components/care/HealthRecord";
import { BookVisit, lastDay, useBook, useMyDoctor, type Pick } from "@/components/care/BookVisit";
import { Input } from "@/components/ui/input";

/*
 * Requirement: one place to ask anything, day or night. Danger words are caught by fixed rules before
 * anything else. AI only works out the topic. Every answer comes from her record, the timetable or the guide.
 */
export const Route = createFileRoute("/demo/ask")({
  head: demoHead("Ask", "Book a visit, see when your doctor is free, or ask a question."),
  component: () => (
    <PatientOnly>
      <Ask />
    </PatientOnly>
  ),
});

type Line = {
  id: number;
  mine?: string;
  reply?: Understood | "danger" | "feel" | "booked" | "sent";
  text?: string;
};
const DAYS = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const START = [
  "When is my doctor free?",
  "Book a visit",
  "What’s my next step?",
  "What should I eat?",
];

function Ask() {
  const { space: s, change, saving } = useCare();
  const guided = useStory() === AT.ask;
  const understand = useServerFn(askAssistant);
  const own = useMyDoctor();
  const book = useBook();
  const [lines, setLines] = useState<Line[]>([]);
  const [text, setText] = useState("");
  const [thinking, setThinking] = useState(false);
  const [booking, setBooking] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const today = s.today || istDate(new Date());
  const pregnant = isPregnant(s, s.activeId);
  const doctors = s.day.status.filter((d) => d.kind === "doctor");
  const name = (id: string) => doctors.find((d) => d.id === id)?.name ?? "";
  const doctorName = own?.name ?? "your care team";

  useEffect(() => {
    if (lines.length > 0) end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [lines, thinking]);
  const add = (line: Omit<Line, "id">) =>
    setLines((all) => [...all, { ...line, id: all.length + 1 }]);

  const send = async (question: string) => {
    const q = question.trim();
    if (!q || thinking) return;
    setText("");
    add({ mine: q });
    // Fixed rules first, in the page itself, so this works with no connection and never waits for AI.
    if (danger(q, s.symptoms)) return add({ reply: "danger", text: q });
    setThinking(true);
    let found: Understood | null = null;
    try {
      found = await understand({ data: { question: q } });
    } catch {
      found = null;
    }
    setThinking(false);
    const words = topicByWords(q, s.articles);
    // "I feel dizzy" is not a question. It goes to her doctor through the short check, with her words kept.
    const about = found?.topic ?? words.topic;
    if (
      feelingsInWords(q, choicesFor(s.symptoms, "me", pregnant)).length > 0 &&
      (!about ||
        (about === "guidance" && !/\?|\b(what|how|which|can i|should|kya|kaise)\b/i.test(q)))
    )
      return add({ reply: "feel", text: q });
    add({ reply: found?.topic ? found : words, text: q });
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void send(text);
  };
  const take = async (pick: Pick) => {
    try {
      await book(pick, crypto.randomUUID());
      add({
        reply: "booked",
        text: `${formatDay(pick.date)}, ${clock(pick.time)} with ${name(pick.doctor_id)}`,
      });
    } catch {
      add({ reply: "booked" });
    }
  };
  const ask = async (question: string) => {
    try {
      await change({ action: "save_question", request_key: crypto.randomUUID(), question });
      add({ reply: "sent", text: `Sent to ${doctorName}. The answer will appear on this page.` });
    } catch {
      add({ reply: "sent", text: SAVE_ERROR });
    }
  };

  /** The soonest free times, spread over different days, never later than her care allows. */
  const soonest = (doctorId: string): Pick[] => {
    const last = lastDay(s.appointments);
    return s.day.slots
      .filter((x) => x.doctor_id === doctorId && (!last || x.date <= last))
      .slice(0, 3)
      .flatMap((x) =>
        x.times[0] ? [{ doctor_id: doctorId, date: x.date, time: x.times[0] }] : [],
      );
  };
  const Times = ({ id, line }: { id: string; line: number }) => {
    // Once she has booked, the earlier choices are no longer offered.
    const list = lines.some((x) => x.id > line && x.reply === "booked") ? [] : soonest(id);
    return (
      <div className="mt-3 grid gap-2">
        {list.map((p) => (
          <button
            key={p.date + p.time}
            className="care-button care-button-primary"
            disabled={saving}
            onClick={() => void take(p)}
          >
            {formatDay(p.date)}, {clock(p.time)}
          </button>
        ))}
        <button className="care-button care-button-quiet" onClick={() => setBooking(true)}>
          See all times and doctors
        </button>
      </div>
    );
  };

  const answer = (line: Line): ReactNode => {
    const q = line.text ?? "";
    if (line.reply === "danger") {
      const note = danger(q, s.symptoms);
      return (
        <div role="alert" className="rounded-2xl bg-destructive p-5 text-destructive-foreground">
          <p className="text-xl font-semibold">{note?.title}</p>
          <p className="mt-1 text-lg">{note?.body}</p>
          <Link
            to="/demo/feel"
            search={{}}
            onClick={() => carryWords(q)}
            className="care-button mt-3 w-full bg-card text-foreground"
          >
            Tell my doctor now
          </Link>
        </div>
      );
    }
    if (line.reply === "feel")
      return (
        <>
          <p>
            I’m sorry you feel this way:{" "}
            {feelingsInWords(q, choicesFor(s.symptoms, "me", pregnant))
              .flatMap((id) => s.symptoms.find((x) => x.id === id) ?? [])
              .map((x) => say(x).toLowerCase())
              .join(", ")}
            . I can’t judge it, but your doctor can. A few short questions will show you how soon to
            be seen.
          </p>
          <Link
            to="/demo/feel"
            search={{}}
            onClick={() => carryWords(q)}
            className="care-button care-button-primary mt-3"
          >
            Tell my doctor how I feel
          </Link>
        </>
      );
    if (line.reply === "booked")
      return q ? (
        <>
          <p className="text-lg font-semibold">Booked: {q}.</p>
          <p className="mt-1">Your care team can see it. You can change it in Plan.</p>
        </>
      ) : (
        <p>That time has just gone. Ask again to see the free ones.</p>
      );
    if (line.reply === "sent") return <p>{q}</p>;
    const u = line.reply;
    if (!u) return null;
    if (u.topic === "book_visit")
      return (
        <>
          <p>These are {doctorName}’s next free times. Tap one to book it.</p>
          <Times id={own?.id ?? ""} line={line.id} />
        </>
      );
    if (u.topic === "doctor_times") {
      const asked = doctors.find((d) =>
        q.toLowerCase().includes((d.name.split(" ")[1] ?? d.name).toLowerCase()),
      );
      const d = asked ?? own;
      const hours = s.day.hours.filter((h) => h.doctor_id === d?.id);
      return (
        <>
          <p>
            {d?.name}
            {d?.id === own?.id ? ", your doctor," : ""} sees mothers on{" "}
            {hours.length > 4 && hours[0]?.weekday === 1
              ? `Monday to ${DAYS[hours.at(-1)?.weekday ?? 5]}`
              : hours.map((h) => DAYS[h.weekday]).join(", ")}
            , {clock(hours[0]?.from ?? "09:00")} to {clock(hours[0]?.until ?? "17:00")}. Pick a free
            time:
          </p>
          <Times id={d?.id ?? ""} line={line.id} />
        </>
      );
    }
    if (u.topic === "next_step") {
      const step = nextStep(s.care_steps);
      const missed = missedSteps(s.care_steps);
      const booked = upcomingVisits(s.appointments, today).find(
        (v) => field(v, "status") === "confirmed" && !field(v, "child_id"),
      );
      return step || missed.length > 0 ? (
        <>
          {missed.map((m) => (
            <p key={field(m, "id")} className="mb-2 font-semibold">
              Your {field(m, "title")} {dueLabel(field(m, "due_end"), today)} and hasn’t happened
              yet.
            </p>
          ))}
          {step && (
            <>
              <p className="text-lg font-semibold">
                {field(step, "title")}, {dueLabel(field(step, "due_end"), today)}
              </p>
              <p className="mt-1">{field(step, "reason")}</p>
            </>
          )}
          {booked ? (
            <p className="mt-2 font-semibold">
              You’re booked: {formatDay(visitDay(booked))},{" "}
              {clock(formatTime(field(booked, "confirmed_for")))}.
            </p>
          ) : (
            <button
              className="care-button care-button-primary mt-3"
              onClick={() => setBooking(true)}
            >
              Book a visit
            </button>
          )}
        </>
      ) : (
        <p>Your plan isn’t ready yet. It appears once your care team confirms your due date.</p>
      );
    }
    if (u.topic === "my_visits") {
      const onDay = s.day.visits.find((v) => ["booked", "moved"].includes(v.state));
      const visits = upcomingVisits(allVisits(s.appointments, s.day), today).filter(
        (v) => !v["on_board"],
      );
      return (
        <>
          {onDay && (
            <p>
              Today at {clock(onDay.time)} with {name(onDay.doctor_id)}.
            </p>
          )}
          {visits.map((v) => (
            <p key={field(v, "id")}>
              {field(v, "confirmed_for")
                ? `${formatDay(visitDay(v))}, ${clock(formatTime(field(v, "confirmed_for")))}`
                : `Asked for ${formatDay(visitDay(v))}, not confirmed yet`}
              : {field(v, "type")}.
            </p>
          ))}
          {!onDay && visits.length === 0 && <p>You have no visit booked.</p>}
          <Link to="/demo/plan" search={{}} className="care-button care-button-primary mt-3">
            Change or cancel a visit
          </Link>
        </>
      );
    }
    if (u.topic === "my_results") {
      const kinds = [...new Set(readingsOf(s.readings, s.activeId).map(kindOf))];
      return kinds.length > 0 ? (
        <>
          {kinds.map((k) => {
            const r = readingsOf(s.readings, s.activeId, k)[0];
            if (!r) return null;
            const rule = matchReading(s.reading_rules, r, pregnant);
            return (
              <p key={k}>
                {KIND[k].label}: <strong>{readingText(r)}</strong>,{" "}
                {formatDay(istDate(field(r, "taken_at")))}.{rule ? ` ${field(rule, "title")}` : ""}
              </p>
            );
          })}
          <Link to="/demo/health" search={{}} className="care-button care-button-quiet mt-3">
            See all results
          </Link>
        </>
      ) : (
        <p>There are no results on your record yet.</p>
      );
    }
    const article = u.topic === "guidance" ? s.articles.find((a) => a.id === u.article) : undefined;
    return (
      <>
        {article ? (
          <>
            <p className="text-lg font-semibold">{article.title}</p>
            <p className="mt-1">{article.body}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              From the hospital’s guide. A draft until a doctor approves it.
            </p>
          </>
        ) : (
          <p>
            {u.topic === "person"
              ? `I can pass this to ${doctorName}.`
              : `I can’t answer that safely. ${doctorName} can.`}
          </p>
        )}
        <button
          className="care-button care-button-quiet mt-3"
          disabled={saving}
          onClick={() => void ask(q)}
        >
          Send my question to {doctorName}
        </button>
      </>
    );
  };

  return (
    <>
      <section className="max-w-2xl py-7">
        <h1 className="text-3xl leading-tight sm:text-4xl">How can I help?</h1>
        <p className="mt-3 text-muted-foreground">
          I’m an AI assistant. AI helps me understand your words. My answers come only from your
          record and the hospital, and I can’t judge symptoms.
        </p>
        <div className="mt-5 grid gap-3" role="log" aria-label="Conversation">
          {lines.map((line) =>
            line.mine ? (
              <p
                key={line.id}
                className="ml-auto max-w-[85%] rounded-2xl bg-primary px-4 py-3 break-words text-primary-foreground"
              >
                {line.mine}
              </p>
            ) : (
              <div
                key={line.id}
                className={cn(
                  "max-w-[95%]",
                  line.reply !== "danger" && "rounded-2xl border border-border bg-card p-4",
                )}
              >
                {answer(line)}
              </div>
            ),
          )}
          {thinking && (
            <p role="status" className="flex items-center gap-2 text-muted-foreground">
              <Sparkles size={18} aria-hidden="true" /> Looking that up…
            </p>
          )}
          <div ref={end} />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {START.map((q, i) => (
            <button
              key={q}
              className={cn(
                "care-button",
                guided && i === 0 && lines.length === 0
                  ? "care-button-primary"
                  : "care-button-quiet",
              )}
              disabled={thinking}
              onClick={() => void send(q)}
            >
              {q}
            </button>
          ))}
        </div>
        <form onSubmit={submit} className="mt-4 flex gap-2">
          <Input
            aria-label="Your question"
            placeholder="Type in English or Hindi"
            maxLength={300}
            className="min-h-12 bg-card text-base"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button
            type="submit"
            aria-label="Send"
            className="care-button care-button-primary min-h-12"
            disabled={thinking || !text.trim()}
          >
            <Send size={20} aria-hidden="true" />
          </button>
        </form>
        {!guided && (
          <p className="mt-4">
            <Link
              to="/demo/feel"
              search={{}}
              className="inline-flex min-h-11 items-center font-semibold text-primary underline"
            >
              I don’t feel right
            </Link>
          </p>
        )}
      </section>
      {!guided && s.saved_questions.length > 0 && (
        <Section title="Questions for your doctor">
          <ul className="divide-y divide-border">
            {s.saved_questions.map((q) => (
              <li key={field(q, "id")} className="py-4">
                <p className="text-lg break-words">{field(q, "question")}</p>
                {field(q, "answer") ? (
                  <p className="mt-2 rounded-2xl bg-secondary p-4">{field(q, "answer")}</p>
                ) : (
                  <p className="text-muted-foreground">
                    Asked {formatDay(istDate(field(q, "created_at")))}. Waiting for an answer.
                  </p>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}
      {booking && (
        <BookVisit
          onClose={() => setBooking(false)}
          onDone={(t) => add({ reply: "booked", text: t.replace(/^Booked: |\.$/g, "") })}
        />
      )}
    </>
  );
}
