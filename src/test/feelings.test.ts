import { describe, expect, it } from "vitest";
import {
  GROUPS,
  OTHER,
  choicesFor,
  feelingsInWords,
  highest,
  rankFeelings,
  readFeelings,
  type Feeling,
} from "@/domain/feelings";
import { danger } from "@/domain/assistant";

const f = (id: string, rules: [string, string][] = [["any", "same_day"]]): Feeling => ({
  id,
  label: id.replace(/^\w+-/, "").replace(/_/g, " "),
  population: id.startsWith("newborn") ? "newborn" : id === OTHER ? "both" : "mother",
  rules: rules.map(([severity, urgency]) => ({ severity, urgency })),
});
const mine = [...GROUPS.flatMap((g) => g.codes.map((c) => f(c))), f(OTHER)];
const baby = ["not_feeding", "fever", "fits", "repeated_vomiting"].map((c) => f(`newborn-${c}`));
const hears = (text: string) => feelingsInWords(text, mine).map((x) => x.replace("mother-", ""));

describe("her own words", () => {
  it.each([
    ["Since yesterday I feel dizzy and very tired", ["dizziness", "tiredness"]],
    ["mujhe chakkar aa rahe hain", ["dizziness"]],
    ["मुझे चक्कर आ रहे हैं और थकान है", ["dizziness", "tiredness"]],
    ["mujhe khoon aa raha hai", ["heavy_bleeding"]],
    ["just a few spots of blood", ["light_bleeding"]],
    ["blood is soaking my pad", ["heavy_bleeding"]],
    ["pounding headache and I see flashing lights", ["headache", "vision_changes"]],
    ["sar dard ho raha hai", ["headache"]],
    ["I threw up all night, can't sleep", ["constant_vomiting", "trouble_sleeping"]],
    ["I keep throwing up", ["constant_vomiting"]],
    ["my heart is racing and I’m so scared", ["racing_heart", "worry_or_panic"]],
    ["baby is not moving much today", ["baby_moving_less"]],
    ["I slipped on the stairs", ["fall_or_knock"]],
    ["my feet are swollen", ["swollen_feet"]],
    ["my left leg is swollen and red", ["swelling_or_pain_in_one_leg"]],
    ["my face is swollen", ["sudden_swelling_of_face_or_hands"]],
    ["soojan aa gayi hai", ["sudden_swelling_of_face_or_hands"]],
    ["it burns when I pee", ["burning_when_passing_urine"]],
    ["pains every ten minutes", ["labour_pains"]],
    ["my palms itch at night", ["itchy_palms_or_soles"]],
    ["ghabrahat ho rahi hai", ["worry_or_panic"]],
    ["I want to die", ["thoughts_of_harming_myself_or_my_baby"]],
  ])("%s", (text, want) => expect(hears(text).sort()).toEqual([...want].sort()));

  it("doesn’t tick what she says she doesn’t have, or everyday words", () => {
    expect(hears("I am tired but no bleeding or fever")).toEqual(["tiredness"]);
    expect(hears("I want my blood test results")).toEqual([]);
    expect(hears("I just want a normal check-up")).toEqual([]);
  });
  it("finds a tick for every danger word the assistant stops at", () => {
    for (const text of [
      "I am bleeding",
      "headache",
      "blurred vision",
      "I had a seizure",
      "I fainted",
      "chest pain",
      "can't breathe",
      "bukhar hai",
      "my water broke",
      "no movement today",
      "swollen hands",
      "pet mein dard",
      "contractions",
      "kill myself",
    ]) {
      expect(danger(text, [])?.urgent).toBe(true);
      expect(hears(text).length).toBeGreaterThan(0);
    }
  });
  it("reads words about a baby against the baby’s list", () => {
    expect(feelingsInWords("she won't feed and has fever", baby)).toEqual([
      "newborn-not_feeding",
      "newborn-fever",
    ]);
  });
});

describe("the list and its rules", () => {
  it("shows only what fits her stage", () => {
    const ids = (pregnant: boolean) => choicesFor(mine, "me", pregnant).map((x) => x.id);
    expect(ids(true)).toContain("mother-baby_moving_less");
    expect(ids(false)).not.toContain("mother-baby_moving_less");
    expect(ids(false)).toContain("mother-painful_red_breast");
  });
  it("lets the most urgent thing decide", () => {
    const list = rankFeelings(
      [
        f("mother-backache", [["mild,moderate", "routine"]]),
        f("mother-chest_pain", [["any", "urgent"]]),
      ],
      "mild",
    );
    expect(list[0]?.id).toBe("mother-chest_pain");
    expect(highest(list)).toBe("urgent");
  });
  it("accepts only listed ids from AI", () => {
    expect(readFeelings("mother-nausea, take-paracetamol", mine)).toEqual(["mother-nausea"]);
    expect(readFeelings("Take rest and drink water.", mine)).toEqual([]);
    expect(readFeelings(OTHER, mine)).toEqual([]);
  });
});
