import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { LessonImportError, parseLessonJsonl } from "./lesson-import.js";

function lesson(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  const content = "Historical lesson content.";
  return {
    id: "PTI215-01",
    version: "2026-12-20.1",
    module: "DTI_MENTOR_SUPPLEMENT_01",
    category: "case",
    title: "Historical case",
    source: "C01",
    language: "en-GB",
    content,
    stage: "staging_only",
    publish: false,
    sha256: createHash("sha256").update(content).digest("hex"),
    ...overrides,
  };
}

describe("parseLessonJsonl", () => {
  it("accepts one intact lesson per nonempty line", () => {
    const parsed = parseLessonJsonl(`${JSON.stringify(lesson())}\n`, 1);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]?.content).toBe("Historical lesson content.");
  });

  it("rejects content whose checksum does not match", () => {
    const record = lesson({ content: "Changed without updating the checksum." });
    expect(() => parseLessonJsonl(JSON.stringify(record))).toThrow(LessonImportError);
  });

  it("rejects duplicate lesson IDs", () => {
    const record = JSON.stringify(lesson());
    expect(() => parseLessonJsonl(`${record}\n${record}`)).toThrow(
      "Duplicate lesson ID",
    );
  });

  it("rejects published records and a mismatched expected count", () => {
    const published = lesson({ publish: true });
    expect(() => parseLessonJsonl(JSON.stringify(published))).toThrow(LessonImportError);
    expect(() => parseLessonJsonl(JSON.stringify(lesson()), 2)).toThrow(
      "Expected 2 lessons, found 1",
    );
  });
});
