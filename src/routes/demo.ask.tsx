import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { field } from "@/domain/care-foundation";
import { formatDay, istDate } from "@/domain/care-view";
import { demoHead } from "@/lib/demo-head";
import { PatientOnly } from "@/components/care/PatientOnly";
import { SAVE_ERROR, useCare } from "@/components/care/space";
import { EmptyNote, Eyebrow, Pill, Section } from "@/components/care/bits";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/demo/ask")({
  head: demoHead("Ask", "Save a question for your care team."),
  component: () => (
    <PatientOnly>
      <Ask />
    </PatientOnly>
  ),
});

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
      <section className="py-7">
        <Eyebrow>Ask</Eyebrow>
        <h1 className="mt-3 text-3xl leading-tight sm:text-4xl">Save a question for your team.</h1>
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
