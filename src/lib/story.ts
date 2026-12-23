import { useSyncExternalStore } from "react";

/**
 * The guided story: one day, one mother, four users. Every step changes what the next person sees.
 * Requirement: after it, a first-time visitor can say what each kind of user does and how they connect.
 */
export type StoryStep = {
  /** Who is signed in. The check-up is done by whichever doctor Ritu chose. */
  as: "ritu" | "meera" | "kiran" | "neha" | "sam";
  role: "patient" | "clinician" | "coordinator" | "admin";
  /** The time on this day. */
  time: string;
  to: "/demo" | "/demo/ask";
  title: string;
  text: string;
  /** What the visitor does on the screen. Next stays hidden until it is done. */
  todo?: string;
  done?: string;
  next: string;
};
export const STORY: StoryStep[] = [
  {
    as: "ritu",
    role: "patient",
    time: "8:30 am",
    to: "/demo",
    title: "Ritu doesn’t feel right.",
    text: "She is 31 weeks pregnant, dizzy and very tired. She has no machine at home, and she doesn’t need one.",
    todo: "Tap I don’t feel right, then Continue, then See what to do.",
    done: "She is told to speak to the clinic today, and her doctor already knows.",
    next: "Sign in as her doctor",
  },
  {
    as: "meera",
    role: "clinician",
    time: "8:40 am",
    to: "/demo",
    title: "Dr. Meera answers her.",
    text: "Farah is more urgent. Nobody answered her in 15 minutes, so Dr. Kiran was told too. Ritu is next, and must be seen today.",
    todo: "Under Ritu, tap Reply, then Send reply.",
    done: "Ritu has her answer, and the care coordinator is asked to make sure she comes.",
    next: "Sign in as the floor manager",
  },
  {
    as: "sam",
    role: "admin",
    time: "10:40 am",
    to: "/demo",
    title: "An emergency takes Dr. Meera away.",
    text: "She is needed in Theatre 2 from 11 am to 2 pm. Ritu’s 11:30 visit falls inside that time.",
    todo: "Beside Dr. Meera Iyer, tap Change, check the times, then Save.",
    done: "Dr. Meera’s line and Theatre 2 changed together. Three more visits are affected.",
    next: "Sign in as the care coordinator",
  },
  {
    as: "neha",
    role: "coordinator",
    time: "10:42 am",
    to: "/demo",
    title: "Neha sees who is affected.",
    text: "Ritu is marked See today, so Neha can’t push her to another day. She can offer another time or another doctor today.",
    todo: "Under Ritu, tap Offer new times, then Send both times.",
    done: "Ritu has two times to choose from. Every other mother has a button too.",
    next: "Back to Ritu",
  },
  {
    as: "ritu",
    role: "patient",
    time: "10:45 am",
    to: "/demo",
    title: "Ritu chooses, before leaving home.",
    text: "She sees her doctor’s reply and why the time changed. She can also say that neither time suits her.",
    todo: "Choose a time.",
    done: "The care coordinator, the floor manager and the doctor all see her answer.",
    next: "Sign in as the doctor who sees her",
  },
  {
    as: "kiran",
    role: "clinician",
    time: "At her visit",
    to: "/demo",
    title: "Her doctor already has the full picture.",
    text: "What Ritu wrote this morning is there, beside her earlier results. Now the check-up goes in.",
    todo: "Under Ritu, tap Add check-up, then Save.",
    done: "A likely reason for her dizziness is found: moderate anaemia. The extra care she needs is listed.",
    next: "Back to Ritu",
  },
  {
    as: "ritu",
    role: "patient",
    time: "4:00 pm",
    to: "/demo/ask",
    title: "Ritu books her next visit herself.",
    text: "She asks the assistant. AI only works out what she means. The free times come from the doctors’ timetable.",
    todo: "Tap When is my doctor free?, then tap a time.",
    done: "It’s booked, and the care coordinator can already see it.",
    next: "Sign in as the floor manager",
  },
  {
    as: "sam",
    role: "admin",
    time: "5:00 pm",
    to: "/demo",
    title: "Sam closes the day.",
    text: "Everything you just did is below, with the time you did it. The numbers under it are counted from the same record.",
    next: "Finish",
  },
];
/** Named steps, so screens don’t depend on their order. */
export const AT = {
  home: 0,
  alert: 1,
  theatre: 2,
  team: 3,
  choose: 4,
  check: 5,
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
