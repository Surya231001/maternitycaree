import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Search, Sparkles } from "lucide-react";
import { field, template } from "@/domain/care-foundation";
import { closestArticle, guideCheck, searchArticles, type GuideReply } from "@/domain/care-guide";
import { firstName, formatDay, istDate } from "@/domain/care-view";
import { askPriya } from "@/lib/care-space.functions";
import { demoHead } from "@/lib/demo-head";
import { cn } from "@/lib/utils";
import { PatientOnly } from "@/components/care/PatientOnly";
import { SAVE_ERROR, useCare } from "@/components/care/space";
import { EmptyNote, Eyebrow, Pill, Section } from "@/components/care/bits";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/demo/ask")({
  head: demoHead("Ask", "Read articles for your stage, ask the AI guide or save a question."),
  component: () => (
    <PatientOnly>
      <Guide />
      <Ask />
    </PatientOnly>
  ),
});

type Turn = { id: string; question: string; reply: GuideReply; saved?: boolean };

/** Priya answers one question at a time from the articles for this person's stage. */
function Guide() {
  const { space: s, change } = useCare();
  const ask = useServerFn(askPriya);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [query, setQuery] = useState("");
  const [problem, setProblem] = useState("");
  const me = s.personas.find((p) => p.id === s.activeId);
  const intro = template(s, "priya");
  const none = template(s, "no_answer");
  const shown = searchArticles(query, s.articles);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const question = text.trim();
    if (!question || busy) return;
    setProblem("");
    // Safety rules and refusals are checked here first, so they show even with no connection.
    let reply = guideCheck(question, s.symptoms);
    if (!reply) {
      setBusy(true);
      try {
        reply = await ask({ data: { question } });
      } catch {
        const article = closestArticle(question, s.articles);
        reply = article ? { kind: "match", article } : { kind: "none" };
      } finally {
        setBusy(false);
      }
    }
    setTurns((t) => [{ id: crypto.randomUUID(), question, reply }, ...t]);
    setText("");
  };
  const save = async (turn: Turn) => {
    setProblem("");
    try {
      await change({ action: "save_question", request_key: turn.id, question: turn.question });
      setTurns((t) => t.map((x) => (x.id === turn.id ? { ...x, saved: true } : x)));
    } catch {
      setProblem(SAVE_ERROR);
    }
  };
  const saveButton = (turn: Turn) =>
    turn.saved ? (
      <p role="status" className="mt-3 font-semibold text-primary">
        Saved for your care team.
      </p>
    ) : (
      <button className="care-button care-button-quiet mt-3" onClick={() => save(turn)}>
        Save for my care team
      </button>
    );

  return (
    <>
      <section className="py-7">
        <Eyebrow>Ask</Eyebrow>
        <h1 className="mt-3 text-3xl leading-tight sm:text-4xl">
          {(intro.title || "Hi, I’m Priya, an AI guide.").replace(
            "Asha",
            firstName(me?.name ?? ""),
          )}
        </h1>
        <p className="mt-3 text-lg text-muted-foreground">{intro.body}</p>
        <form onSubmit={submit} className="mt-5 grid max-w-2xl gap-3">
          <Label htmlFor="priya-question" className="text-base">
            Ask Priya a question
          </Label>
          <Input
            id="priya-question"
            maxLength={300}
            className="min-h-12 bg-card text-base"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div>
            <button
              type="submit"
              className="care-button care-button-primary"
              disabled={busy || !text.trim()}
            >
              <Sparkles size={18} aria-hidden="true" /> {busy ? "Priya is reading…" : "Ask Priya"}
            </button>
          </div>
        </form>
        {problem && (
          <p role="alert" className="mt-3 text-destructive">
            {problem}
          </p>
        )}
        <ul className="mt-5 grid max-w-2xl gap-4" aria-live="polite">
          {turns.map((turn) => {
            const r = turn.reply;
            return (
              <li
                key={turn.id}
                className={cn(
                  "rounded-2xl border bg-card p-4",
                  r.kind === "safety" && r.urgent ? "border-destructive" : "border-border",
                )}
              >
                <p className="text-muted-foreground">You asked: {turn.question}</p>
                <div className="mt-2">
                  <Pill tone="quiet">
                    {r.kind === "match"
                      ? "Article match"
                      : r.kind === "safety"
                        ? "Safety guidance"
                        : "Priya · AI guide"}
                  </Pill>
                </div>
                {r.kind === "safety" && (
                  <>
                    <p className="mt-2 text-xl font-semibold">{r.title}</p>
                    <p className="mt-1 text-lg">{r.body}</p>
                    <Link
                      to="/demo/feel"
                      search={{}}
                      className="care-button care-button-primary mt-3"
                    >
                      Tell us how you feel
                    </Link>
                  </>
                )}
                {r.kind === "refusal" && (
                  <>
                    <p className="mt-2 text-lg">{r.text}</p>
                    {saveButton(turn)}
                  </>
                )}
                {r.kind === "answer" && (
                  <>
                    <p className="mt-2 text-lg">{r.text}</p>
                    <p className="mt-2 font-semibold">Source: {r.source}</p>
                  </>
                )}
                {r.kind === "match" && (
                  <>
                    <p className="mt-2 text-muted-foreground">
                      Priya isn’t available right now. This article is the closest match.
                    </p>
                    <p className="mt-2 font-semibold">{r.article.title}</p>
                    <p className="mt-1 text-lg">{r.article.body}</p>
                    {saveButton(turn)}
                  </>
                )}
                {r.kind === "none" && (
                  <>
                    <p className="mt-2 text-lg font-semibold">
                      {none.title || "I don’t have an approved answer."}
                    </p>
                    <p className="mt-1">{none.body || "Save this for your care team?"}</p>
                    {saveButton(turn)}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      <Section title="Articles for you">
        {s.articles.length === 0 ? (
          <EmptyNote>No articles are shown right now. You can save a question below.</EmptyNote>
        ) : (
          <>
            <div className="relative max-w-md">
              <Search
                size={18}
                className="absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                aria-label="Search articles"
                placeholder="Search articles"
                className="min-h-11 bg-card pl-10 text-base"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            {shown.length === 0 ? (
              <div className="mt-4">
                <EmptyNote>No article matches that search.</EmptyNote>
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-border">
                {shown.map((a) => (
                  <li key={a.id} className="py-4">
                    <h3 className="font-sans text-lg font-semibold">{a.title}</h3>
                    <p className="mt-1">{a.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Section>
    </>
  );
}

const LIMIT = 500;
function Ask() {
  const { space: s, change, saving } = useCare();
  const [text, setText] = useState("");
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [notice, setNotice] = useState("");
  const [problem, setProblem] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setNotice("");
    if (!text.trim()) {
      setProblem("Write your question first.");
      return;
    }
    setProblem("");
    try {
      await change({ action: "save_question", request_key: key, question: text.trim() });
      setText("");
      setKey(crypto.randomUUID());
      setNotice("Saved for your care team.");
    } catch {
      setProblem(SAVE_ERROR);
    }
  };
  return (
    <>
      <section className="border-t border-border py-7">
        <h2 className="text-2xl">Save a question for your team</h2>
        <p className="mt-3 text-lg text-muted-foreground">
          Write it down now so it isn’t forgotten at your visit. This is not for urgent concerns. If
          you need care now, use Get help.
        </p>
        <form onSubmit={submit} className="mt-6 grid max-w-2xl gap-3" noValidate>
          <Label htmlFor="question" className="text-base">
            Your question
          </Label>
          <Textarea
            id="question"
            rows={4}
            maxLength={LIMIT}
            className="min-h-28 bg-card text-base"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setProblem("");
            }}
            aria-invalid={problem ? true : undefined}
            aria-describedby="question-count"
          />
          <p id="question-count" className="text-sm text-muted-foreground">
            {text.length} of {LIMIT} characters
          </p>
          {problem && (
            <p role="alert" className="text-destructive">
              {problem}
            </p>
          )}
          <div>
            <button type="submit" className="care-button care-button-primary" disabled={saving}>
              {saving ? "Saving…" : "Save question"}
            </button>
          </div>
          <p role="status" className="min-h-6 font-semibold text-primary">
            {notice}
          </p>
        </form>
      </section>
      <Section title="Your saved questions">
        {s.saved_questions.length === 0 ? (
          <EmptyNote>You haven’t saved a question yet.</EmptyNote>
        ) : (
          <ul className="divide-y divide-border">
            {s.saved_questions.map((q) => (
              <li key={field(q, "id")} className="py-4">
                <div className="flex flex-wrap items-center gap-3">
                  <Pill tone={field(q, "status") === "answered" ? "teal" : "quiet"}>
                    {field(q, "status") === "answered" ? "Answered" : "Saved"}
                  </Pill>
                  <span className="text-sm text-muted-foreground">
                    {formatDay(istDate(field(q, "created_at")))}
                  </span>
                </div>
                <p className="mt-2 text-lg break-words">{field(q, "question")}</p>
                {field(q, "answer") && (
                  <p className="mt-2 rounded-2xl bg-secondary p-4">{field(q, "answer")}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
