import { useSyncExternalStore } from "react";

/**
 * The guided story: one morning at a small hospital, and one visit that is saved instead of lost.
 * Requirement: a first-time visitor can say what the product is for after the first step, and sees
 * how a saved visit leads to a birth at this hospital. Symptom reports are left for looking around.
 */
export type StoryStep = {
  as: "meera" | "neha" | "ritu";
  to: "/demo" | "/impact";
  title: string;
  text: string;
  /** What the visitor does on the screen. Next stays hidden until it is done. */
  todo?: string;
  done?: string;
  next: string;
};
export const STORY: StoryStep[] = [
  {
    as: "neha",
    to: "/demo",
    title: "Neha sees the whole day on one page.",
    text: "She runs the care team by phone. Doctors, operation theatres, check-up rooms and visits used to be in separate sheets.",
    next: "Then a doctor gets an emergency",
  },
  {
    as: "meera",
    to: "/demo",
    title: "Dr. Meera has an emergency operation.",
    text: "Three mothers are due to see her before 2 pm. Usually nobody tells them in time.",
    todo: "Tap I’m going into theatre, then Save.",
    done: "The whole team can see it.",
    next: "See what Neha sees now",
  },
  {
    as: "neha",
    to: "/demo",
    title: "The affected visits are already listed.",
    text: "Neha doesn’t have to work out who needs a call. She starts with Ritu.",
    todo: "Tap Offer new times, then Send both times.",
    done: "Ritu has two times to choose from.",
    next: "See it as Ritu",
  },
  {
    as: "ritu",
    to: "/demo",
    title: "Ritu hasn’t left home yet.",
    text: "Without this, she’d have travelled to find no doctor.",
    todo: "Choose a time.",
    done: "Her visit is saved, and nobody had to call.",
    next: "Later that day",
  },
  {
    as: "neha",
    to: "/demo",
    title: "Now Neha asks the question that matters.",
    text: "Ritu wasn’t sure about giving birth here, because an earlier visit was cancelled. Neha can offer to book her next one now, with her own doctor.",
    todo: "Tap Update for Ritu, then Save her answer.",
    done: "Ritu plans to give birth here.",
    next: "See what the hospital gains",
  },
  {
    as: "neha",
    to: "/impact",
    title: "One saved visit can keep a birth.",
    text: "In this invented example, 37 mothers left after a visit was changed or missed. Those are the ones this helps first.",
    next: "Finish",
  },
];
/** Named steps, so screens don’t depend on their order. */
export const AT = { day: 0, theatre: 1, team: 2, choose: 3, plan: 4, results: 5 } as const;

const KEY = "care-story";
const listeners = new Set<() => void>();
let step: number | null | undefined;
const read = (): number | null => {
  if (step === undefined) {
    try {
      const raw = sessionStorage.getItem(KEY);
      const n = raw === null ? Number.NaN : Number(raw);
      step = Number.isInteger(n) && n >= 0 && n < STORY.length ? n : null;
    } catch {
      step = null;
    }
  }
  return step;
};
export function setStory(next: number | null) {
  step = next;
  try {
    if (next === null) sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, String(next));
  } catch {
    // Private windows can refuse storage; the story still works until a reload.
  }
  listeners.forEach((l) => l());
}
/** The current step of the guided story, or null when the visitor is looking around freely. */
export const useStory = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    () => null,
  );
