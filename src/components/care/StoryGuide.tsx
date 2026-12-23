import { ArrowRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { STORY, setStory } from "@/lib/story";
import { RoleMark } from "./RoleMark";

/** What is happening on this screen of the story, and the one thing to do. */
export function StoryNote({ step, ready, who }: { step: number; ready: boolean; who: string }) {
  const now = STORY[step];
  if (!now) return null;
  return (
    <section aria-label="Guide" className="rounded-2xl bg-primary p-5 text-primary-foreground">
      <div className="flex items-center justify-between gap-3">
        <p className="font-semibold">
          Step {step + 1} of {STORY.length} · {now.time}
        </p>
        <Link
          to="/signin"
          search={{}}
          onClick={() => setStory(null)}
          className="inline-flex min-h-11 items-center underline"
        >
          Leave
        </Link>
      </div>
      <p className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        <RoleMark role={now.role} dark /> <span>{who}’s screen</span>
      </p>
      <h2 className="text-2xl">{now.title}</h2>
      <p className="mt-2 text-lg">{now.text}</p>
      <p role="status" className="mt-2 text-lg font-semibold">
        {ready ? now.done : now.todo}
      </p>
    </section>
  );
}

/** Appears only when the step is finished, so there is never a second button to choose from. */
export function StoryNext({
  step,
  busy,
  onNext,
}: {
  step: number;
  busy: boolean;
  onNext: () => void;
}) {
  return (
    <div className="sticky bottom-0 z-30 -mx-5 mt-6 border-t border-border bg-card px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:mx-0 sm:rounded-t-2xl sm:border-x">
      <button
        className="care-button care-button-primary min-h-14 w-full text-lg"
        disabled={busy}
        onClick={onNext}
      >
        {busy ? "Opening…" : STORY[step]?.next} <ArrowRight size={20} aria-hidden="true" />
      </button>
    </div>
  );
}
