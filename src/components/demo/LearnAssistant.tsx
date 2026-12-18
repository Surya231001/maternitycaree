import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Bot, Send } from "lucide-react";

import { inputCls } from "@/components/demo/kit";

type Msg = { role: "user" | "assistant"; content: string };

// Conversation lives in component memory only; cleared on reload.
export function LearnAssistant() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Only finished answers are announced, so screen readers don't read partial text.
  const [announcement, setAnnouncement] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Keep the newest message in view while an answer streams in.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  async function send() {
    const text = input.trim();
    if (!text || busy) return;
    const next: Msg[] = [...messages, { role: "user", content: text }];
    setMessages([...next, { role: "assistant", content: "" }]);
    setInput("");
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/public/learn-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.filter((m) => m.role === "user") }),
      });
      if (!res.ok || !res.body) {
        throw new Error(
          res.status === 429
            ? "You've asked a lot of questions. Please wait a few minutes and try again."
            : res.status === 402
              ? "AI credits have run out for this workspace."
              : "The assistant couldn't answer. Please try again.",
        );
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        setMessages([...next, { role: "assistant", content: acc }]);
      }
      if (!acc) throw new Error("The assistant couldn't answer. Please try again.");
      setAnnouncement(`Assistant answered: ${acc}`);
    } catch (e) {
      setMessages(next);
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  }

  return (
    <div className="space-y-3">
      <p className="flex items-start gap-2 rounded-lg bg-muted p-3 text-sm text-muted-foreground">
        <Bot className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          AI-powered, general education only — not a clinician. It can't diagnose or decide urgency.
          In an emergency call <strong>112</strong>.
        </span>
      </p>
      <div ref={listRef} className="max-h-96 space-y-3 overflow-y-auto">
        {messages.map((m, i) =>
          m.role === "user" ? (
            <p
              key={i}
              className="ml-auto w-fit max-w-[85%] rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground"
            >
              {m.content}
            </p>
          ) : (
            <div key={i} className="prose prose-sm max-w-none text-foreground">
              {m.content ? (
                <ReactMarkdown>{m.content}</ReactMarkdown>
              ) : (
                <p className="text-muted-foreground">Thinking…</p>
              )}
            </div>
          ),
        )}
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <label htmlFor="learn-q" className="sr-only">
          Ask a question
        </label>
        <textarea
          id="learn-q"
          ref={inputRef}
          rows={2}
          maxLength={500}
          className={inputCls}
          placeholder="Ask about pregnancy or how to use the app…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          aria-label="Send"
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-primary text-primary-foreground disabled:opacity-50"
        >
          <Send className="size-4" aria-hidden />
        </button>
      </form>
    </div>
  );
}
