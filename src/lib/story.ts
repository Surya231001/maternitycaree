import { useSyncExternalStore } from "react";

/**
 * The guided story: one morning at a small hospital. A mother's emergency takes a doctor into theatre,
 * and the care team keeps the three visits behind it from being lost.
 * Requirement: a first-time visitor sees both sides, the mother's and the hospital's, one tap at a time.
 */
export type StoryStep = {
  as: "farah" | "meera" | "neha" | "ritu";
  to: "/demo" | "/demo/feel" | "/impact";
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
    title: "Farah is at home with a headache.",
    text: "She is 34 weeks pregnant. She opens the hospital’s app and it asks a few questions.",
    todo: "Her answers are filled in. Tap See what to do.",
    next: "",
  },
  {
    as: "farah",
    to: "/demo/feel",
    title: "She knows what to do at once.",
    text: "Blurred vision with high blood pressure is a danger sign. She doesn’t guess, and she comes to your hospital.",
    next: "See what her doctor sees",
  },
  {
    as: "meera",
    to: "/demo",
    title: "Dr. Meera sees Farah first.",
    text: "Her blood pressure, answers and history are in one place.",
    todo: "Tap Reply on Farah’s report.",
    done: "Farah has your reply.",
    next: "Farah arrives. Continue",
  },
  {
    as: "meera",
    to: "/demo",
    title: "Farah needs an operation now.",
    text: "Dr. Meera has three clinic visits before 2 pm. Usually the care team finds out too late.",
    todo: "Tap I’m going into theatre, then Save.",
    done: "The whole team can see it.",
    next: "See what the care team sees",
  },
  {
    as: "neha",
    to: "/demo",
    title: "Neha runs the care team by phone.",
    text: "She works in another city. She used to find out when an angry family called. Now each affected visit is already listed.",
    todo: "Tap Offer new times for Ritu, then Send.",
    done: "Ritu has two times to choose from.",
    next: "See it as Ritu",
  },
  {
    as: "ritu",
    to: "/demo",
    title: "Ritu hasn’t left home yet.",
    text: "Without this, she’d have travelled to find no doctor. She was already unsure about giving birth here.",
    todo: "Choose a time.",
    done: "Done. No phone call was needed.",
    next: "See what the hospital gains",
  },
  {
    as: "ritu",
    to: "/impact",
    title: "This is why the hospital pays for it.",
    text: "Each mother kept is a delivery kept. The numbers below are invented for this demo.",
    next: "Finish",
  },
];
/** Named steps, so screens don’t depend on their order. */
export const AT = {
  questions: 0,
  result: 1,
  doctor: 2,
  theatre: 3,
  team: 4,
  choose: 5,
  results: 6,
} as const;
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
