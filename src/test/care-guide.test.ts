import { describe, expect, it } from "vitest";
import { closestArticle, safetyFor } from "@/domain/care-guide";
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
describe("question box rules", () => {
  it("shows fixed safety guidance when the question names a symptom", () => {
    expect(safetyFor("I have heavy bleeding, what medicine helps?", symptoms)).toMatchObject({
      urgent: true,
      title: "This needs care now.",
    });
    expect(safetyFor("Is a headache normal?", symptoms)).toMatchObject({
      urgent: false,
      title: "Speak to the clinic today.",
    });
    expect(safetyFor("What should I pack for hospital?", symptoms)).toBeUndefined();
  });
  it("finds the closest article, or none", () => {
    expect(closestArticle("What goes in my hospital bag?", articles)?.id).toBe("article-5");
    expect(closestArticle("Tell me about football", articles)).toBeUndefined();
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
