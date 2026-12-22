import { GUIDANCE, higherUrgency, isSelfHarm, type Urgency } from "./care-view";

/** Pure rules for the question box: fixed safety guidance first, then the closest article. No AI. */
export type GuideArticle = { id: string; title: string; body: string };
export type GuideSymptom = { id: string; label: string; rules: { urgency: string }[] };
export type SafetyNote = { urgent: boolean; title: string; body: string };

const clean = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** A question that names a listed symptom gets the fixed guidance, at that symptom's highest urgency. */
export const safetyFor = (question: string, symptoms: GuideSymptom[]): SafetyNote | undefined => {
  const q = ` ${clean(question)} `;
  let found: Urgency | undefined;
  let selfHarm = false;
  for (const s of symptoms) {
    const label = clean(s.label);
    if (s.id.startsWith("both-") || !label || !q.includes(` ${label} `)) continue;
    if (isSelfHarm(s.id)) selfHarm = true;
    for (const r of s.rules) {
      if (r.urgency !== "urgent" && r.urgency !== "same_day" && r.urgency !== "routine") continue;
      found = found ? higherUrgency(found, r.urgency) : r.urgency;
    }
    found ??= "same_day";
  }
  if (selfHarm) return { urgent: true, ...GUIDANCE.self_harm };
  if (!found) return undefined;
  return { urgent: found === "urgent", ...GUIDANCE[found] };
};

const STOP = new Set(
  "what when where which while with would should could about after before have does this that your from they them there will been being into more than then very much many some just also know tell need want feel like".split(
    " ",
  ),
);
const words = (text: string) =>
  clean(text)
    .split(" ")
    .filter((w) => w.length > 3 && !STOP.has(w));
/** The article sharing the most meaningful words with the question; none when nothing is shared. */
export const closestArticle = (
  question: string,
  articles: GuideArticle[],
): GuideArticle | undefined => {
  const asked = new Set(words(question));
  let best: GuideArticle | undefined;
  let top = 0;
  for (const a of articles) {
    const title = new Set(words(a.title));
    const body = new Set(words(a.body));
    let score = 0;
    for (const w of asked) score += (title.has(w) ? 2 : 0) + (body.has(w) ? 1 : 0);
    if (score > top) {
      top = score;
      best = a;
    }
  }
  return best;
};
