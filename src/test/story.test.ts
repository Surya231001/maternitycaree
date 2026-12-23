import { afterEach, describe, expect, it } from "vitest";
import { AT, STORY, setStory } from "@/lib/story";

afterEach(() => setStory(null));
describe("guided story", () => {
  it("stays short and gives each step one thing to do", () => {
    expect(STORY).toHaveLength(8);
    for (const s of STORY) expect(Boolean(s.todo || s.next)).toBe(true);
  });
  it("remembers the step for a reload and forgets it on leaving", () => {
    setStory(2);
    expect(sessionStorage.getItem("care-story")).toBe("2");
    setStory(null);
    expect(sessionStorage.getItem("care-story")).toBeNull();
  });
  it("follows one day through all four users, and starts and ends where it should", () => {
    expect(new Set(STORY.map((x) => x.role))).toEqual(
      new Set(["patient", "clinician", "coordinator", "admin"]),
    );
    expect(STORY[AT.home]?.as).toBe("ritu");
    expect(STORY.at(-1)?.role).toBe("admin");
    expect(AT.results).toBe(STORY.length - 1);
  });
});
