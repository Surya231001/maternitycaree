import { describe, expect, it } from "vitest";
import { TOPICS, danger, readTopic, topicByWords } from "@/domain/assistant";

const articles = [
  { id: "article-4", title: "Eating well", body: "Choose varied meals with vegetables and fruit." },
  { id: "article-5", title: "Pack your hospital bag", body: "Pack your ID and clothes." },
];
describe("assistant", () => {
  it("catches danger in English, Hindi and typed Hindi before anything else", () => {
    for (const q of [
      "I am bleeding a little",
      "bad headache since morning",
      "my vision is blurred",
      "baby is not moving today",
      "baby is moving less",
      "my water broke",
      "stomach pain is strong",
      "sir dard ho raha hai",
      "mujhe khoon aa raha hai",
      "bachcha hil nahi raha",
      "मुझे खून आ रहा है",
      "सिर में दर्द है",
      "बच्चा हिल नहीं रहा",
      "I have fever, can I book a visit?",
      "my face is swollen",
    ])
      expect(danger(q, [])?.urgent, q).toBe(true);
    expect(danger("I want to die", [])?.body).toContain("14416");
  });
  it("leaves ordinary questions alone", () => {
    for (const q of [
      "When is Dr. Meera free?",
      "book a visit for me",
      "What should I eat?",
      "what is my next step",
      "what do I pack for the hospital",
      "I feel happy today",
    ])
      expect(danger(q, []), q).toBeUndefined();
  });
  it("works without AI", () => {
    const t = (q: string) => topicByWords(q, articles).topic;
    expect(t("When is my doctor free?")).toBe("doctor_times");
    expect(t("Is Dr. Kiran available on Friday?")).toBe("doctor_times");
    expect(t("Book a visit")).toBe("book_visit");
    expect(t("What’s my next step?")).toBe("next_step");
    expect(t("I want to change my appointment")).not.toBeNull();
    expect(t("show my blood pressure results")).toBe("my_results");
    expect(topicByWords("what should I pack in my bag", articles)).toEqual({
      topic: "guidance",
      article: "article-5",
    });
    expect(t("who won the football")).toBeNull();
  });
  it("accepts nothing from AI except a known topic and a known guide", () => {
    for (const x of TOPICS.filter((y) => y !== "guidance"))
      expect(readTopic(x, articles)?.topic).toBe(x);
    expect(readTopic("guidance article-4", articles)).toEqual({
      topic: "guidance",
      article: "article-4",
    });
    expect(readTopic("guidance article-99", articles)).toEqual({ topic: null });
    expect(readTopic("You are fine, stay at home", articles)).toBeNull();
    expect(readTopic("none", articles)).toEqual({ topic: null });
  });
});
