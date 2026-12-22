import { afterEach, describe, expect, it } from "vitest";
import { FARAH, STORY, setStory } from "@/lib/story";

afterEach(() => setStory(null));
describe("guided story", () => {
  it("stays short and gives each step one thing to do", () => {
    expect(STORY).toHaveLength(5);
    for (const s of STORY) expect(Boolean(s.todo || s.next)).toBe(true);
  });
  it("remembers the step for a reload and forgets it on leaving", () => {
    setStory(2);
    expect(sessionStorage.getItem("care-story")).toBe("2");
    setStory(null);
    expect(sessionStorage.getItem("care-story")).toBeNull();
  });
  it("does not use a severe headache, so the follow-up questions decide", () => {
    expect(FARAH.severity).toBe("moderate");
    expect(FARAH.answers["headache-vision"]).toBe("yes");
  });
});
