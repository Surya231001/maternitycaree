/*
 * Requirement: a mother can say how she feels without a machine, a number or a medical word.
 * 1. She ticks what she notices, or writes it. Fixed word lists turn her words into ticks she can change.
 * 2. The hospital's rules decide how soon she needs care. The most urgent thing she ticked decides.
 * 3. AI is asked only when the word lists find nothing, and it can only add ticks from the same list.
 */
import { higherUrgency, urgencyFor, type Urgency } from "./care-view";

export type Feeling = {
  id: string;
  label: string;
  population: string;
  rules: { severity: string; urgency: string }[];
};
export const OTHER = "both-Something_else";

/** Everyday words for each symptom. Anything not here uses the hospital's own label. */
const SAY: Record<string, string> = {
  "mother-heavy_bleeding": "Bleeding, more than a few spots",
  "mother-light_bleeding": "A few spots of blood",
  "mother-fluid_leaking": "Water leaking",
  "mother-bad_smelling_discharge": "Discharge that smells bad",
  "mother-belly_pain": "Belly pain",
  "mother-labour_pains": "Tightening that comes and goes",
  "mother-fall_or_knock": "I fell, or my belly was hit",
  "mother-swelling_or_pain_in_one_leg": "One leg swollen or painful",
  "mother-painful_red_breast": "Painful, red breast",
  "mother-wound_redness_or_discharge": "Stitches red or leaking",
  "mother-vision_changes": "Blurred sight or flashing lights",
  "mother-dizziness": "Dizzy or light-headed",
  "mother-fainting": "I fainted",
  "mother-seizure": "Fits",
  "mother-trouble_breathing": "Hard to breathe",
  "mother-racing_heart": "Heart racing or pounding",
  "mother-baby_moving_less": "Baby moving less than usual",
  "mother-nausea": "Feeling sick",
  "mother-constant_vomiting": "Vomiting again and again",
  "mother-heartburn": "Heartburn or acidity",
  "mother-burning_when_passing_urine": "Burning when I pass urine",
  "mother-tiredness": "Very tired or weak",
  "mother-fever": "Fever or shivering",
  "mother-sudden_swelling_of_face_or_hands": "Face or hands suddenly swollen",
  "mother-swollen_feet": "Swollen feet or ankles",
  "mother-itchy_palms_or_soles": "Itchy palms or soles",
  "mother-worry_or_panic": "Worry or panic that won’t settle",
  "mother-low_mood": "Feeling low or tearful",
  "mother-trouble_sleeping": "Can’t sleep",
  "mother-thoughts_of_harming_myself_or_my_baby": "Thoughts of harming myself or my baby",
  [OTHER]: "Something else",
};
export const say = (f: { id: string; label: string }) =>
  SAY[f.id] ?? f.label.charAt(0).toUpperCase() + f.label.slice(1);

const m = (...codes: string[]) => codes.map((c) => `mother-${c}`);
export const GROUPS: { id: string; title: string; codes: string[] }[] = [
  {
    id: "energy",
    title: "Tired, fever, swelling or itching",
    codes: m(
      "tiredness",
      "fever",
      "swollen_feet",
      "sudden_swelling_of_face_or_hands",
      "itchy_palms_or_soles",
    ),
  },
  {
    id: "head",
    title: "Head, eyes or dizziness",
    codes: m("dizziness", "headache", "vision_changes", "fainting", "seizure"),
  },
  {
    id: "pain",
    title: "Pain or a fall",
    codes: m(
      "belly_pain",
      "labour_pains",
      "backache",
      "leg_cramps",
      "swelling_or_pain_in_one_leg",
      "painful_red_breast",
      "wound_redness_or_discharge",
      "fall_or_knock",
    ),
  },
  {
    id: "bleeding",
    title: "Bleeding or leaking",
    codes: m("light_bleeding", "heavy_bleeding", "fluid_leaking", "bad_smelling_discharge"),
  },
  {
    id: "stomach",
    title: "Feeling sick, stomach or toilet",
    codes: m(
      "nausea",
      "constant_vomiting",
      "heartburn",
      "constipation",
      "burning_when_passing_urine",
    ),
  },
  {
    id: "breath",
    title: "Breathing or heart",
    codes: m("trouble_breathing", "racing_heart", "chest_pain"),
  },
  { id: "baby", title: "Baby’s movements", codes: m("baby_moving_less") },
  {
    id: "mind",
    title: "Worry, mood or sleep",
    codes: m(
      "worry_or_panic",
      "low_mood",
      "trouble_sleeping",
      "thoughts_of_harming_myself_or_my_baby",
    ),
  },
];
const ONLY_PREGNANT = new Set(m("baby_moving_less", "labour_pains", "fluid_leaking"));
const ONLY_AFTER = new Set(m("painful_red_breast", "wound_redness_or_discharge"));
/** What this person can choose from: her own list by stage, or the newborn's. */
export const choicesFor = <T extends Feeling>(
  all: T[],
  who: "me" | "newborn",
  pregnant: boolean,
): T[] =>
  all.filter((f) =>
    who === "newborn"
      ? f.population !== "mother"
      : f.population !== "newborn" && !(pregnant ? ONLY_AFTER : ONLY_PREGNANT).has(f.id),
  );

/** Everyday words in English, Hindi, and Hindi typed in English letters. Doctors must approve the list. */
const BLOOD = String.raw`(?:\bbleed\w*|\bblood(?! ?(?:pressure|test|sugar|group|report))|\bkhoon|खून)`;
const LOTS = String.raw`(?:heav\w*|a lot|lots|too much|soak\w*|clots?|zyada|jyada|bahut|बहुत|ज़्यादा)`;
const LITTLE = String.raw`(?:spots?|spotting|a (?:little|bit|drop)|light|slight|few drops|thoda|halka|थोड़ा|हल्का)`;
const PAIN = String.raw`(?:pain\w*|hurt\w*|ach\w*|cramp\w*|sore)`;
const BELLY = String.raw`\b(?:belly|stomach|tummy|abdom\w*|ribs?|pelvi\w*)`;
const near = (a: string, b: string, gap = 18) =>
  new RegExp(`${a}.{0,${gap}}${b}|${b}.{0,${gap}}${a}`, "i");
const WORDS: [string, RegExp][] = [
  ["heavy_bleeding", new RegExp(BLOOD, "i")],
  ["light_bleeding", new RegExp(`\\bspotting|${near(BLOOD, LITTLE).source}`, "i")],
  [
    "fluid_leaking",
    /\bwater(s)? (broke|broken|is leak|leak)|\bleaking|\bgush|\bpaani (aa|nik|gir)|पानी (आ|निकल|गिर)/i,
  ],
  ["bad_smelling_discharge", /smell\w*.{0,18}discharge|discharge.{0,18}smell|\bbadbu|बदबू/i],
  [
    "belly_pain",
    new RegExp(`${near(BELLY, PAIN).source}|\\bpet (mein |me )?dard|पेट.{0,8}दर्द`, "i"),
  ],
  [
    "labour_pains",
    /\bcontraction|\blabou?r pain|\btighten|\bcomes? and goes?\b|\bpains? every\b|प्रसव/i,
  ],
  [
    "backache",
    new RegExp(`${near(String.raw`\bback\b`, PAIN).source}|\\bbackache|\\bkamar|कमर`, "i"),
  ],
  ["leg_cramps", near(String.raw`\b(?:legs?|calf|calves|foot|feet)`, String.raw`cramp\w*`)],
  [
    "swelling_or_pain_in_one_leg",
    near(
      String.raw`\b(?:one|left|right|ek) (?:leg|calf|pair)`,
      String.raw`(?:swell\w*|swollen|red|hot|${PAIN})`,
    ),
  ],
  ["painful_red_breast", /\bbreasts?\b.{0,18}(red|pain|hurt|hard|sore)/i],
  [
    "wound_redness_or_discharge",
    /\b(stitch\w*|wound|cut)\b.{0,18}(red|leak|pus|open|smell|hurt|pain)/i,
  ],
  [
    "fall_or_knock",
    /\bi fell\b|\bfell (down|on|from)|\bhad a fall|\bslipped|\baccident|\bhit my (belly|stomach|tummy)|\bgir (gayi|gai|gyi)|गिर ग/i,
  ],
  [
    "headache",
    /\bheadache|\bmigraine|\bhead (is )?(hurt|pain|ach|throb)|\bs(a|i)r ?(mein |me )?dard|सिर.{0,6}दर्द/i,
  ],
  [
    "vision_changes",
    /\bblur|\bvision|\bcan(no|')?t see|\bflash(es|ing)|\bseeing (spots|double)|\bdhundh?la|धुंधला/i,
  ],
  ["dizziness", /\bdizz|\blight.?headed|\bgidd|\bhead (is )?spin|\bunsteady|\bchakkar|चक्कर/i],
  ["fainting", /\bfaint|\bpassed out|\bblack(ed)? ?out|\bbehosh|बेहोश/i],
  ["seizure", /\bfits\b|\bseizure|\bconvuls|\bdaura|दौरा/i],
  ["trouble_breathing", /\bbreath|\bsaans|साँस|सांस/i],
  ["racing_heart", /\bheart.{0,14}(rac|pound|fast|beat)|\bpalpitat|\bdhadkan|धड़कन/i],
  [
    "chest_pain",
    /\bchest\b.{0,14}(pain|hurt|tight|press|heavy)|\bseene (mein |me )?dard|सीने.{0,8}दर्द/i,
  ],
  [
    "baby_moving_less",
    /\b(not|less|stopped|isn'?t|hardly|barely) (mov|kick)|\bmov(es|ing|ement|ements).{0,14}(less|stop|slow)|\bno (movement|kicks)|\b(baby|bachcha).{0,16}(quiet|nahi hil|hil nahi)|\bhil nahi|हिल.{0,8}(नहीं|कम)/i,
  ],
  ["constant_vomiting", /\bvomit|\bthr(ow|owing|own|ew) up|\bulti\b|\bultiya|उल्टी/i],
  ["nausea", /\bnause|\bqueasy|\bfeel(ing)? sick|\bji mach(a)?l|मितली/i],
  ["heartburn", /\bheartburn|\bacidity|\breflux|\bseene (mein |me )?jalan|एसिडिटी/i],
  ["constipation", /\bconstipat|\bkabz|कब्ज/i],
  [
    "burning_when_passing_urine",
    near(
      String.raw`\b(?:pee\w*|urin\w*|wee|peshab)`,
      String.raw`(?:burn\w*|sting\w*|jalan|${PAIN})`,
    ),
  ],
  ["tiredness", /\btired|\bweak|\bexhaust|\bno energy|\bfatigue|\bthak|\bkamzor|थक|कमज़ोर|कमजोर/i],
  ["fever", /\bfever|\btemperature|\bchills|\bshiver|\bbukhar|बुखार/i],
  [
    "sudden_swelling_of_face_or_hands",
    near(
      String.raw`\b(?:face|hands?|fingers?|eyes?|chehr\w*|haath)`,
      String.raw`(?:swell\w*|swollen|puff\w*|soojan|sujan)`,
    ),
  ],
  [
    "swollen_feet",
    near(
      String.raw`\b(?:feet|foot|ankles?|legs|pairon)`,
      String.raw`(?:swell\w*|swollen|puff\w*|soojan|sujan)`,
    ),
  ],
  ["itchy_palms_or_soles", /\bitch|\bkhujli|खुजली/i],
  [
    "worry_or_panic",
    /\banxi|\bpanic|\bworr(y|ied|ying)|\bscared|\bafraid|\bnervous|\btension\b|\bghabra|घबरा|\bdar lag|डर लग/i,
  ],
  ["low_mood", /\bsad\b|\bhopeless|\bcry|\bfeel(ing)? (low|empty|down)|\bdepress|\budaas|उदास/i],
  [
    "trouble_sleeping",
    /\b(can(no|')?t|not|unable to|trouble|no) sleep|\binsomnia|\bneend nahi|नींद नहीं/i,
  ],
  [
    "thoughts_of_harming_myself_or_my_baby",
    /\bsuicid|\bkill (myself|me|my ?self)|\bend my life|\bwant to die|\b(hurt|harm)(ing)? (myself|my baby)|\bmar(na|ne) chaht|आत्महत्या|मरना चाहती/i,
  ],
];
const NEWBORN: [string, RegExp][] = [
  [
    "not_feeding",
    /\b(not|won'?t|isn'?t|refus\w*|stopped) (feed|drink|suck|tak)|\bdoodh nahi|दूध नहीं/i,
  ],
  ["hard_to_wake", /\b(hard|difficult) to wake|\bwon'?t wake|\bvery sleepy|\bfloppy/i],
  ["fast_or_difficult_breathing", /\bbreath|\bsaans|साँस|सांस/i],
  ["fits", /\bfits?\b|\bseizure|\bjerk|दौरा/i],
  ["fever", /\bfever|\bhot\b|\bbukhar|बुखार/i],
  ["feels_cold", /\bcold (to touch|hands|body|skin)|\bfeels cold|\bthand|ठंडा/i],
  ["yellow_skin_after_24_hours", /\byellow|\bjaundice|\bpeel(a|iya)|पीला|पीलिया/i],
  ["fewer_wet_nappies", /\b(few|less|no|dry).{0,10}(napp|diaper)|\bnot (pee|wet)/i],
  ["repeated_vomiting", /\bvomit|\bthrow(ing)? up|\bulti|उल्टी/i],
  ["redness_around_the_cord", /\bcord\b|\bnavel|\bnaabhi|नाभि/i],
];
/** "No bleeding" is not a sign of bleeding. Longer sentences are still read as they are, to be safe. */
const withoutNo = (text: string) =>
  text.replace(
    /\b(?:no|without|not any|don't have(?: any)?|do not have(?: any)?) (?:more |other )?(?:heavy |light )?(bleeding|blood|spotting|fever|headache|pain|vomiting|swelling|dizziness|leaking|cramps|contractions)(?:(?:,| or| and) (?:no )?(bleeding|blood|spotting|fever|headache|pain|vomiting|swelling|dizziness|leaking|cramps|contractions))*/gi,
    " ",
  );

/** The symptoms her own words describe. She always sees them as ticks and can change them. */
export const feelingsInWords = (words: string, choices: Feeling[]): string[] => {
  const text = withoutNo(words.replace(/[’‘]/g, "'"));
  const newborn = choices.some((c) => c.population === "newborn");
  const known = new Set(choices.map((c) => c.id));
  const found = new Set(
    (newborn ? NEWBORN : WORDS)
      .filter(([, re]) => re.test(text))
      .map(([code]) => `${newborn ? "newborn" : "mother"}-${code}`),
  );
  const both = (a: string, b: string) => found.has(`mother-${a}`) && found.has(`mother-${b}`);
  // Bleeding with no amount counts as the more serious one. "A little" moves it down, "a lot" keeps it.
  if (both("heavy_bleeding", "light_bleeding"))
    found.delete(near(BLOOD, LOTS).test(text) ? "mother-light_bleeding" : "mother-heavy_bleeding");
  if (both("leg_cramps", "swelling_or_pain_in_one_leg") && !/swell|swollen|red|hot/i.test(text))
    found.delete("mother-swelling_or_pain_in_one_leg");
  if (both("swollen_feet", "swelling_or_pain_in_one_leg")) found.delete("mother-swollen_feet");
  // Swelling with no place named is read as the more serious kind.
  if (
    /\bswell|\bswollen|\bsoojan|\bsujan|सूजन/i.test(text) &&
    ![...found].some((c) => /swell|swollen/.test(c))
  )
    found.add("mother-sudden_swelling_of_face_or_hands");
  return [...found].filter((id) => known.has(id));
};

/** AI may only add ticks from this list. Anything else it says is thrown away. */
export const readFeelings = (raw: string, choices: { id: string }[]): string[] =>
  choices
    .filter(
      (c) =>
        c.id !== OTHER &&
        raw
          .toLowerCase()
          .split(/[^a-z0-9_-]+/)
          .includes(c.id),
    )
    .map((c) => c.id)
    .slice(0, 4);
export const feelingInstructions = (choices: Feeling[]) =>
  `A pregnant woman or new mother says how she feels, in English, Hindi or a mix. Pick the ids below that she clearly describes, at most 4. Never answer her, never guess a disease.
${choices
  .filter((c) => c.id !== OTHER)
  .map((c) => `${c.id} = ${say(c)}`)
  .join("\n")}
Reply with the ids only, separated by commas. If none fits, reply none.`;

/** How soon each ticked thing needs care, most urgent first. The first one leads the report. */
export const rankFeelings = (
  ticked: Feeling[],
  severity: string,
): { id: string; urgency: Urgency }[] => {
  const order: Record<Urgency, number> = { urgent: 0, same_day: 1, routine: 2 };
  return ticked
    .map((f) => ({ id: f.id, urgency: urgencyFor(f.rules, severity) }))
    .sort((a, b) => order[a.urgency] - order[b.urgency]);
};
/** True when a tick is urgent however strong it feels, so help is shown before any question. */
export const alwaysUrgent = (f: Feeling) =>
  f.rules.some((r) => r.severity === "any" && r.urgency === "urgent");
export const highest = (list: { urgency: Urgency }[]): Urgency =>
  list.reduce<Urgency>((top, x) => higherUrgency(top, x.urgency), "routine");

/** Her words, carried from the assistant to the form in memory only, never in the address. */
let carried = "";
export const carryWords = (text: string) => {
  carried = text;
};
export const takeWords = () => {
  const text = carried;
  carried = "";
  return text;
};
