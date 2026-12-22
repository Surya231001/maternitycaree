import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { field } from "@/domain/care-foundation";
import { closestArticle, safetyFor, type GuideArticle, type SafetyNote } from "@/domain/care-guide";
import { formatDay, istDate } from "@/domain/care-view";
import { demoHead } from "@/lib/demo-head";
import { cn } from "@/lib/utils";
import { PatientOnly } from "@/components/care/PatientOnly";
import { SAVE_ERROR, useCare } from "@/components/care/space";
import { Section } from "@/components/care/bits";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/*
 * Requirement: one box for a question that can wait. A person on the care team answers it.
 * If the words name a listed symptom, fixed safety guidance shows first.
 */
export const Route = createFileRoute("/demo/ask")({
  head: demoHead("Ask a question", "Send your care team a question that can wait."),
  component: () => (
    <PatientOnly>
      <Ask />
    </PatientOnly>
  ),
});

function Ask() {
  const { space: s, change, saving } = useCare();
  const [text, setText] = useState("");
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [problem, setProblem] = useState("");
  const [safety, setSafety] = useState<SafetyNote>();
  const [article, setArticle] = useState<GuideArticle>();
  const [sent, setSent] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const question = text.trim();
    setSent(false);
    if (!question) return setProblem("Write your question first.");
    setProblem("");
    // Shown before saving, so it appears even with no connection.
    setSafety(safetyFor(question, s.symptoms));
    setArticle(closestArticle(question, s.articles));
    try {
      await change({ action: "save_question", request_key: key, question });
      setText("");
      setKey(crypto.randomUUID());
      setSent(true);
    } catch {
      setProblem(SAVE_ERROR);
    }
  };
  return (
    <>
      <section className="max-w-2xl py-7">
        <h1 className="text-3xl leading-tight sm:text-4xl">Ask a question that can wait</h1>
        <p className="mt-3 text-lg text-muted-foreground">
          Your care team answers here. If something feels wrong now,{" "}
          <Link to="/demo/feel" search={{}} className="font-semibold text-primary underline">
            report it instead
          </Link>
          .
        </p>
        <form onSubmit={submit} className="mt-6 grid gap-3" noValidate>
          <Label htmlFor="question" className="text-base">
            Your question
          </Label>
          <Textarea
            id="question"
            rows={4}
            maxLength={500}
            className="min-h-28 bg-card text-base"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setProblem("");
            }}
            aria-invalid={problem ? true : undefined}
          />
          {problem && (
            <p role="alert" className="text-destructive">
              {problem}
            </p>
          )}
          <div>
            <button type="submit" className="care-button care-button-primary" disabled={saving}>
              {saving ? "Sending…" : "Send question"}
            </button>
          </div>
          <p role="status" className="min-h-6 font-semibold text-primary">
            {sent && "Sent. The answer will appear here."}
          </p>
        </form>
        {safety && (
          <div
            role="alert"
            className={cn(
              "mt-2 rounded-2xl p-5",
              safety.urgent ? "bg-destructive text-destructive-foreground" : "bg-accent",
            )}
          >
            <p className="text-xl font-semibold">{safety.title}</p>
            <p className="mt-1 text-lg">{safety.body}</p>
          </div>
        )}
        {article && !safety && (
          <div className="mt-2 rounded-2xl bg-secondary p-5">
            <p className="text-muted-foreground">While you wait, this may help:</p>
            <p className="mt-1 text-lg font-semibold">{article.title}</p>
            <p className="mt-1">{article.body}</p>
          </div>
        )}
      </section>
      {s.saved_questions.length > 0 && (
        <Section title="Your questions">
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
    </>
  );
}
