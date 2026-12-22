import { describe, expect, it } from "vitest";
import { closestArticle, guideCheck, parseGuideReply, searchArticles } from "@/domain/care-guide";
import { sortQueue, isUnanswered, vaccineStatus } from "@/domain/care-view";

const symptoms = [
  { id: "mother-heavy_bleeding", label: "heavy bleeding", rules: [{ urgency: "urgent" }] },
  {
    id: "mother-headache",
    label: "headache",
    rules: [{ urgency: "routine" }, { urgency: "same_day" }],
  },
  { id: "both-Something_else", label: "Something else", rules: [{ urgency: "same_day" }] },
];
const articles = [
  {
    id: "article-5",
    title: "Pack your hospital bag",
    body: "Pack your ID, reports and a phone charger.",
  },
  { id: "article-10", title: "Safe sleep", body: "Place your baby on the back for every sleep." },
];
describe("AI guide rules", () => {
  it("runs the safety rules before anything else", () => {
    expect(guideCheck("I have heavy bleeding, what medicine helps?", symptoms)).toMatchObject({
      kind: "safety",
      urgent: true,
      title: "This needs care now.",
    });
    expect(guideCheck("Is a headache normal?", symptoms)).toMatchObject({
      kind: "safety",
      urgent: false,
      title: "Speak to the clinic today.",
    });
  });
  it("refuses diagnosis, medicines, doses and report reading", () => {
    for (const q of [
      "What dose should I take?",
      "Can you read my scan report?",
      "Which medicine is safe?",
      "Can you diagnose this?",
    ])
      expect(guideCheck(q, symptoms)?.kind).toBe("refusal");
    expect(guideCheck("What should I pack for hospital?", symptoms)).toBeUndefined();
  });
  it("answers only with a known article and names it", () => {
    expect(
      parseGuideReply('{"article_id":"article-10","answer":"On the back."}', articles),
    ).toEqual({
      kind: "answer",
      text: "On the back.",
      source: "Safe sleep",
    });
    expect(parseGuideReply('{"article_id":"article-99","answer":"x"}', articles).kind).toBe("none");
    expect(parseGuideReply('{"article_id":null,"answer":""}', articles).kind).toBe("none");
    expect(parseGuideReply("not json", articles).kind).toBe("none");
  });
  it("finds the closest article, or none", () => {
    expect(closestArticle("What goes in my hospital bag?", articles)?.id).toBe("article-5");
    expect(closestArticle("Tell me about football", articles)).toBeUndefined();
    expect(searchArticles("sleep", articles).map((a) => a.id)).toEqual(["article-10"]);
  });
});
describe("queue and baby record", () => {
  it("orders urgent, same day, routine, then longest waiting; answered is not waiting", () => {
    const q = [
      { id: "r", urgency: "routine", status: "saved", created_at: "2026-12-01T00:00:00Z" },
      { id: "s", urgency: "same_day", status: "seen", created_at: "2026-12-20T00:00:00Z" },
      { id: "u2", urgency: "urgent", status: "saved", created_at: "2026-12-22T02:00:00Z" },
      { id: "u1", urgency: "urgent", status: "saved", created_at: "2026-12-22T01:00:00Z" },
      { id: "a", urgency: "urgent", status: "answered", created_at: "2026-12-21T00:00:00Z" },
    ];
    expect(sortQueue(q.filter(isUnanswered)).map((x) => x["id"])).toEqual(["u1", "u2", "s", "r"]);
  });
  it("shows a vaccine as given only with a date and a source", () => {
    const window = { due_start: "2026-12-29", due_end: "2026-12-29" };
    expect(
      vaccineStatus(
        { status: "given", given_on: "2026-11-17", source: "hospital record", ...window },
        "2026-12-22",
      ),
    ).toBe("given");
    expect(
      vaccineStatus({ status: "given", given_on: null, source: null, ...window }, "2026-12-22"),
    ).toBe("upcoming");
    expect(vaccineStatus({ status: "not_given", ...window }, "2026-12-29")).toBe("due");
    expect(vaccineStatus({ status: "not_given", ...window }, "2026-12-30")).toBe("overdue");
  });
});
