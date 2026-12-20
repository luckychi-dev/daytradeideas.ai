import { createHash } from "node:crypto";
import { z } from "zod";

const lessonSchema = z.object({
  id: z.string().regex(/^[A-Z0-9][A-Z0-9-]{1,79}$/),
  version: z.string().regex(/^\d{4}-\d{2}-\d{2}\.\d+$/),
  module: z.string().regex(/^[A-Z][A-Z0-9_]{1,79}$/),
  category: z.enum(["case", "comparison", "execution", "coaching"]),
  title: z.string().trim().min(1).max(200),
  source: z.string().trim().min(1).max(80),
  language: z.literal("en-GB"),
  content: z.string().min(1).max(50_000),
  stage: z.literal("staging_only"),
  publish: z.literal(false),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
}).strict();

export type MentorLesson = z.infer<typeof lessonSchema>;

export class LessonImportError extends Error {}

export function parseLessonJsonl(text: string, expectedCount?: number): MentorLesson[] {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const lessons: MentorLesson[] = [];
  const ids = new Set<string>();
  for (const [index, line] of lines.entries()) {
    let value: unknown;
    try {
      value = JSON.parse(line);
    } catch {
      throw new LessonImportError(`Line ${index + 1} is not valid JSON.`);
    }
    const parsed = lessonSchema.safeParse(value);
    if (!parsed.success) {
      const detail = parsed.error.issues
        .map((issue) => `${issue.path.join(".") || "record"}: ${issue.message}`)
        .join("; ");
      throw new LessonImportError(`Line ${index + 1} is invalid: ${detail}`);
    }
    const lesson = parsed.data;
    if (ids.has(lesson.id)) {
      throw new LessonImportError(`Duplicate lesson ID: ${lesson.id}`);
    }
    const checksum = createHash("sha256").update(lesson.content, "utf8").digest("hex");
    if (checksum !== lesson.sha256) {
      throw new LessonImportError(`Checksum mismatch for ${lesson.id}.`);
    }
    ids.add(lesson.id);
    lessons.push(lesson);
  }
  if (expectedCount !== undefined && lessons.length !== expectedCount) {
    throw new LessonImportError(
      `Expected ${expectedCount} lessons, found ${lessons.length}.`,
    );
  }
  return lessons;
}
