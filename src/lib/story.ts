import { useSyncExternalStore } from "react";

/**
 * The guided story: one worry, from the person who has it to the doctor who answers it.
 * Requirement: a first-time visitor understands the product in about two minutes, one step at a time.
 */
export type StoryStep = {
  as: "farah" | "meera";
  to: "/demo" | "/demo/feel";
  title: string;
  text: string;
  /** What the visitor does on the screen. Next stays hidden until it is done. */
  todo?: string;
  done?: string;
  next: string;
};
export const STORY: StoryStep[] = [
  {
    as: "farah",
    to: "/demo/feel",
    title: "This is Farah. She has a headache.",
    text: "She is at home, 34 weeks pregnant with her first baby. Is it just tiredness? She opens the app.",
    todo: "We’ve filled this in. Tap Continue.",
    next: "",
  },
  {
    as: "farah",
    to: "/demo/feel",
    title: "The app asks what else she notices.",
    text: "Headaches are common in pregnancy. These answers show when one can’t wait.",
    todo: "Her answers are filled in. Tap See what to do.",
    next: "",
  },
  {
    as: "farah",
    to: "/demo/feel",
    title: "Now she knows. She doesn’t have to guess.",
    text: "Blurred vision with high blood pressure is a danger sign in pregnancy. The app says so at once, even if no doctor is online.",
    next: "See what her doctor sees",
  },
  {
    as: "meera",
    to: "/demo",
    title: "Now you are Farah’s doctor, Dr. Meera.",
    text: "Farah is first in the list, with her blood pressure and answers in one place.",
    todo: "Tap Reply on Farah’s report.",
    done: "Your reply is sent.",
    next: "Go back to Farah",
  },
  {
    as: "farah",
    to: "/demo",
    title: "Farah has her answer.",
    text: "She sees who replied and what to do next. Her report stayed open until someone did.",
    next: "Finish",
  },
];
/** Named steps, so screens don’t depend on their order. */
export const AT = { report: 0, questions: 1, result: 2, doctor: 3, answer: 4 } as const;
/** What Farah noticed, ready in the form so the visitor only taps. */
export const FARAH = {
  symptom: "mother-headache",
  severity: "moderate",
  answers: {
    "headache-vision": "yes",
    "headache-lasting": "yes",
    "headache-swelling": "no",
    "headache-belly": "no",
  },
  systolic: "156",
  diastolic: "102",
  reply:
    "I’ve seen your report. Please come to the emergency department now and bring someone with you. I’ve told the team to expect you.",
} as const;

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
