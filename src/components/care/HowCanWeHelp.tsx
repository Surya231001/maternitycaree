import { Link } from "@tanstack/react-router";
import { CalendarDays, HeartHandshake, MessageCircle, Stethoscope } from "lucide-react";
import { cn } from "@/lib/utils";

const WAYS = [
  {
    id: "feel",
    icon: Stethoscope,
    title: "I don’t feel right",
    text: "Tick what you notice, or say it in your own words.",
    go: { to: "/demo/feel", search: {} },
  },
  {
    id: "visit",
    icon: CalendarDays,
    title: "I just want a visit",
    text: "Choose a doctor, a day and a time. No health questions.",
    go: null,
  },
  {
    id: "mind",
    icon: HeartHandshake,
    title: "I’m worried or feeling low",
    text: "Worry, mood and sleep matter too.",
    go: { to: "/demo/feel", search: { about: "mind" } },
  },
  {
    id: "ask",
    icon: MessageCircle,
    title: "I have a question",
    text: "Ask in English or Hindi, day or night.",
    go: { to: "/demo/ask", search: {} },
  },
] as const;

/**
 * Four ways in. A visit never needs a health question, and saying how she feels never needs a machine.
 * In the guided story only the first one is open.
 */
export function HowCanWeHelp({ guided, onBook }: { guided: boolean; onBook: () => void }) {
  return (
    <section aria-labelledby="help-title" className="mt-6">
      <h2 id="help-title" className="text-2xl">
        How can we help today?
      </h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {WAYS.map(({ id, icon: Icon, title, text, go }) => {
          const closed = guided && id !== "feel";
          const card = cn(
            "flex w-full items-center gap-4 rounded-2xl border bg-card p-4 text-left",
            guided && id === "feel" ? "border-2 border-primary" : "border-border",
            closed ? "opacity-50" : "hover:border-primary",
          );
          const inside = (
            <>
              <Icon size={24} className="shrink-0 text-primary" aria-hidden="true" />
              <span>
                <span className="block text-lg font-semibold">{title}</span>
                <span className="block text-muted-foreground">{text}</span>
              </span>
            </>
          );
          return go && !closed ? (
            <Link key={id} {...go} className={card}>
              {inside}
            </Link>
          ) : (
            <button key={id} className={card} disabled={closed} onClick={onBook}>
              {inside}
            </button>
          );
        })}
      </div>
    </section>
  );
}
