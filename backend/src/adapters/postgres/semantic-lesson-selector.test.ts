import { describe, expect, it } from "vitest";
import { parseLessonSelectionIds } from "./semantic-lesson-selector.js";

describe("parseLessonSelectionIds", () => {
  const allowed = new Set(["PTI215-08", "SEL03", "COACH04"]);

  it("accepts string IDs and object IDs emitted by the selector model", () => {
    expect(parseLessonSelectionIds(
      '["PTI215-08", {"id":"SEL03","content":"ignored"}]',
      allowed,
      4,
    )).toEqual(["PTI215-08", "SEL03"]);
  });

  it("discards invented IDs, duplicates and incomplete JSON", () => {
    expect(parseLessonSelectionIds(
      '["COACH04", {"id":"MADE-UP"}, "COACH04"]',
      allowed,
      4,
    )).toEqual(["COACH04"]);
    expect(parseLessonSelectionIds('[{"id":"SEL03","content":"trunc', allowed, 4))
      .toEqual([]);
  });
});
