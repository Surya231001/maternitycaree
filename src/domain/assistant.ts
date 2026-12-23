import {
  closestArticle,
  safetyFor,
  type GuideArticle,
  type GuideSymptom,
  type SafetyNote,
} from "./care-guide";
import { GUIDANCE } from "./care-view";

/*
 * Requirement: the assistant may help her find things, never judge her health.
 * 1. Fixed words for danger are checked first, here in the page. AI is never asked.
 * 2. AI (or simple word matching, when AI isn't there) only picks one of the topics below.
 * 3. The answer comes from her own record, the doctors' timetable or the hospital's guide.
 */
export const TOPICS = [
  "book_visit",
  "doctor_times",
  "next_step",
  "my_visits",
  "my_results",
  "guidance",
  "person",
] as const;
export type Topic = (typeof TOPICS)[number];
export type Understood = { topic: Topic | null; article?: string | undefined };

/** Everyday words for danger, in English, Hindi and Hindi typed in English letters. Doctors must approve the list. */
const DANGER =
  /\bbleed|\bblood (is )?com|\bspotting|\bkhoon|खून|\bheadache|\bhead (is )?(hurt|pain|ach)|\bsi(r|rr) ?(mein|me)? ?dard|सिर.{0,6}दर्द|\bblur|\bvision|\bcan(no|')?t see|\bdhundh?la|धुंधला|\bfits?\b|\bseizure|\bfaint|\bdaura|दौरा|\bchest\b.{0,12}(pain|hurt|tight)|\bbreath|\bsaans|साँस|सांस|\bfever|\bbukhar|बुखार|\bwater (broke|broken|is leak|leak)|\bleaking|\bpaani (aa|nik|gir)|पानी (आ|निकल|गिर)|\b(not|less|stopped|isn.?t) (moving|kicking)|\bmov(es|ing|ement).{0,14}(less|stop|slow)|\bno (movement|kicks)|\bhil nahi|हिल.{0,8}(नहीं|कम)|\bswell|\bswollen|\bsoojan|\bsujan|सूजन|\b(belly|stomach|tummy|abdom\w*)\b.{0,16}(pain|hurt|ache|cramp)|\b(severe|bad|strong|sharp) pain|\bpet (mein|me)? ?dard|पेट.{0,8}दर्द|\bcontraction|\bconvuls/i;
const SELF_HARM =
  /\bsuicid|\bkill (myself|me|my ?self)|\bend my life|\bwant to die|\bhurt (myself|my baby)|\bharm (myself|my baby)|\bmar(na|ne) chaht|आत्महत्या|मरना चाहती/i;
export const danger = (text: string, symptoms: GuideSymptom[]): SafetyNote | undefined => {
  if (SELF_HARM.test(text)) return { urgent: true, ...GUIDANCE.self_harm };
  const listed = safetyFor(text, symptoms);
  if (listed?.urgent) return listed;
  return DANGER.test(text) ? { urgent: true, ...GUIDANCE.urgent } : listed;
};

const has = (text: string, words: RegExp) => words.test(text);
/** Used when AI is away or out of its daily allowance, so the assistant never stops working. */
export const topicByWords = (text: string, articles: GuideArticle[]): Understood => {
  const t = text.toLowerCase();
  if (
    has(
      t,
      /\b(when|which day|what time|timing|available|availab\w*|free|kab)\b.*\b(dr|doctor|meera|kiran|latha)\b|\b(dr|doctor|meera|kiran|latha)\b.*\b(available|free|timing|come|sit|when|kab|milegi|milenge)\b|डॉक्टर.*कब/,
    )
  )
    return { topic: "doctor_times" };
  if (has(t, /\b(book|schedule|appointment|make a visit|see (the|a|my) doctor|milna)\b|अपॉइंटमेंट/))
    return { topic: "book_visit" };
  if (
    has(
      t,
      /\b(my (next )?visits?|my appointments?|when is my|change my|cancel|reschedule|move my)\b/,
    )
  )
    return { topic: "my_visits" };
  if (
    has(
      t,
      /\b(next step|what('?s| is) next|what (do|should) i do next|next (test|scan)|my plan|which (test|scan)|due)\b|आगे क्या/,
    )
  )
    return { topic: "next_step" };
  if (
    has(
      t,
      /\b(my (result|report|reading|blood pressure|bp|sugar|haemoglobin|hemoglobin|weight|progress)s?|how am i doing)\b/,
    )
  )
    return { topic: "my_results" };
  if (has(t, /\b(talk|speak|call|person|human|nurse|someone)\b/)) return { topic: "person" };
  // Short everyday words that the guide's titles don't use.
  const near = (
    [
      [/\b(eat|food|diet|fruit|drink|khana|khau|khaana)\b|खाना|खाऊं/, /eating/i],
      [/\b(pack|bag|bring to hospital)\b/, /bag/i],
      [/\b(labou?r|delivery start)\b/, /labou?r/i],
      [/\b(vaccine|vaccination|tika)\b|टीका/, /vaccine/i],
      [/\b(breastfeed|feed|milk)\w*\b/, /feeding/i],
      [/\b(danger|warning) signs?\b/, /warning signs/i],
    ] as const
  ).find(([words]) => words.test(t));
  const article =
    (near && articles.find((a) => near[1].test(a.title))) ?? closestArticle(text, articles);
  return article ? { topic: "guidance", article: article.id } : { topic: null };
};
/** Only a known topic and a known article are ever accepted from AI. */
export const readTopic = (raw: string, articles: { id: string }[]): Understood | null => {
  const [topic = "", article = ""] = raw.toLowerCase().match(/[a-z]+(?:[_-][a-z0-9]+)*/g) ?? [];
  if (topic === "none") return { topic: null };
  const known = TOPICS.find((x) => x === topic);
  if (!known) return null;
  if (known !== "guidance") return { topic: known };
  return articles.some((a) => a.id === article) ? { topic: known, article } : { topic: null };
};
export const instructions = (articles: { id: string; title: string }[]) =>
  `You sort messages from a pregnant woman or new mother into one topic. She may write in English, Hindi or a mix. Never answer her.
Topics:
book_visit = wants to book or make an appointment
doctor_times = asks when a doctor is free, available or sits
next_step = asks what is next in her care plan, or which test or scan is due
my_visits = asks about, wants to change or cancel a visit she already has
my_results = asks about her own readings, results or progress
guidance = general question that one of the guides below covers
person = wants to talk to a person
none = anything else
Guides: ${articles.map((a) => `${a.id} = ${a.title}`).join("; ")}
Reply with the topic word only. For guidance, reply "guidance" and the guide id, for example: guidance article-4`;
