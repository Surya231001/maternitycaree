import { useSyncExternalStore } from "react";

/**
 * The guided story: one morning at a small hospital, and one visit that is saved instead of lost.
 * Requirement: a first-time visitor can say what the product is for after the first step, and sees
 * how a saved visit leads to a birth at this hospital. Symptom reports are left for looking around.
 */
export type StoryStep = {
  as: "asha" | "meera" | "neha" | "ritu";
  to: "/demo" | "/demo/ask" | "/impact";
  title: string;
  text: string;
  /** What the visitor does on the screen. Next stays hidden until it is done. */
  todo?: string;
  done?: string;
  next: string;
};
export const STORY: StoryStep[] = [
  {
    as: "asha",
    to: "/demo",
    title: "It starts with the mother.",
    text: "Asha is 28 weeks, at home. She sees how far along she is and what’s done, and sends her own blood pressure.",
    todo: "Tap Add a reading, then Save.",
    done: "Asha knows what to do now, and her doctor has already been told.",
    next: "See it as her doctor",
  },
  {
    as: "meera",
    to: "/demo",
    title: "Dr. Meera sees Asha’s reading at once.",
    text: "It comes with her earlier readings and history. If nobody answers in 15 minutes, the backup doctor is told too.",
    todo: "Under Asha, tap Reply, then Send reply.",
    done: "Asha has her answer, and Neha has a call to make.",
    next: "Then a mother comes in",
  },
  {
    as: "meera",
    to: "/demo",
    title: "One check-up shows who is high risk.",
    text: "Meenakshi is here for her first scan, and her blood test is back. Fixed rules sort every mother by risk and give the reason.",
    todo: "Under Meenakshi, tap Add check-up, then Save.",
    done: "Meenakshi is now high risk, with the reason and the extra care she needs.",
    next: "Then the doctor gets an emergency",
  },
  {
    as: "meera",
    to: "/demo",
    title: "Dr. Meera has an emergency operation.",
    text: "It runs from 11 am to 2 pm. Three mothers are due to see her in that time, and usually nobody tells them.",
    todo: "Tap I’m going into theatre, check the times, then Save.",
    done: "The whole team can see it.",
    next: "See what Neha sees now",
  },
  {
    as: "neha",
    to: "/demo",
    title: "The affected visits are already listed.",
    text: "Three are because of the operation. In the other two, a doctor is on leave and a mother has no ride. We’ll follow Ritu.",
    todo: "Under Ritu, tap Offer new times, then Send both times.",
    done: "Ritu has two times to choose from.",
    next: "See it as Ritu",
  },
  {
    as: "ritu",
    to: "/demo",
    title: "Ritu hasn’t left home yet.",
    text: "Without this, she’d have travelled to find no doctor.",
    todo: "Choose a time, or tap Neither suits me.",
    done: "Neha sees her answer straight away.",
    next: "Then Ritu has a question",
  },
  {
    as: "ritu",
    to: "/demo/ask",
    title: "Ritu asks the assistant, any time of day.",
    text: "AI only works out what she means. The answer comes from the doctors’ real timetable. A danger sign skips AI and tells her to get care now.",
    todo: "Tap When is my doctor free?, then tap a time.",
    done: "It’s booked, and Neha can already see it.",
    next: "See what the hospital can measure",
  },
  {
    as: "neha",
    to: "/impact",
    title: "Is every mother getting her care on time?",
    text: "The head of maternity can check this every week. The patients and numbers here are invented.",
    next: "Finish",
  },
];
/** Named steps, so screens don’t depend on their order. */
export const AT = {
  home: 0,
  alert: 1,
  check: 2,
  theatre: 3,
  team: 4,
  choose: 5,
  ask: 6,
  results: 7,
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
