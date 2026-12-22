import { GUIDANCE, higherUrgency, isSelfHarm, type Urgency } from "./care-view";

/** Pure rules for Priya, the AI guide. Safety and refusals run before any AI call. */
export type GuideArticle = { id: string; title: string; body: string };
export type GuideSymptom = { id: string; label: string; rules: { urgency: string }[] };
export type GuideReply =
  | { kind: "safety"; urgent: boolean; title: string; body: string }
  | { kind: "refusal"; text: string }
  | { kind: "answer"; text: string; source: string }
  | { kind: "match"; article: GuideArticle }
  | { kind: "none" };

const clean = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** A question that names a listed symptom gets the fixed guidance, at that symptom's highest urgency. */
export const safetyFor = (question: string, symptoms: GuideSymptom[]): GuideReply | undefined => {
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
  if (selfHarm) return { kind: "safety", urgent: true, ...GUIDANCE.self_harm };
  if (!found) return undefined;
  return { kind: "safety", urgent: found === "urgent", ...GUIDANCE[found] };
};

const REFUSE =
  /\b(diagnos\w*|medicines?|medications?|tablets?|pills?|drugs?|dos(e|es|age)|mg|prescri\w*|antibiotics?|painkillers?|reports?|results?)\b/i;
export const REFUSAL_TEXT =
  "I can’t diagnose, advise on medicines or doses, or read reports. Your care team can help with this.";
export const refusalFor = (question: string): GuideReply | undefined =>
  REFUSE.test(question) ? { kind: "refusal", text: REFUSAL_TEXT } : undefined;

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
export const searchArticles = (query: string, articles: GuideArticle[]): GuideArticle[] => {
  const q = clean(query);
  return q ? articles.filter((a) => clean(`${a.title} ${a.body}`).includes(q)) : articles;
};

/** Reads the AI's JSON. Anything without a known article becomes "no approved answer". */
export const parseGuideReply = (raw: string, articles: GuideArticle[]): GuideReply => {
  try {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    const data: unknown = JSON.parse(raw.slice(start, end + 1));
    if (typeof data !== "object" || data === null) return { kind: "none" };
    const record = data as Record<string, unknown>;
    const article = articles.find((a) => a.id === record["article_id"]);
    const answer = typeof record["answer"] === "string" ? record["answer"].trim() : "";
    if (!article || !answer) return { kind: "none" };
    return { kind: "answer", text: answer.slice(0, 400), source: article.title };
  } catch {
    return { kind: "none" };
  }
};
/** Checks that never need a network: safety first, then refusals. */
export const guideCheck = (question: string, symptoms: GuideSymptom[]): GuideReply | undefined =>
  safetyFor(question, symptoms) ?? refusalFor(question);
