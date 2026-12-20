import { createHash } from "node:crypto";
import type { Pool } from "pg";
import type { MentorLesson } from "./lesson-import.js";
import { IngestionStore } from "./store.js";
import type { KnowledgeChunkDraft, PlannedSource } from "./types.js";

function sourceForLesson(
  lesson: MentorLesson,
  collectionKey: string,
  relativePath: string,
): PlannedSource {
  return {
    key: `${collectionKey}:${lesson.id}`,
    relativePath: `${relativePath}#${lesson.id}`,
    title: `${lesson.id} — ${lesson.title}`,
    version: lesson.version,
    moduleCode: lesson.module,
    authorOrSpeaker: `Day Trade Ideas / ${lesson.source}`,
    authorityLayer: "B",
    approvalStatus: "validation_required",
    retrievalPermission: "admin_only",
    contentType: `mentor-${lesson.category}`,
    topicTags: [lesson.module, lesson.category, lesson.stage],
    kind: "text",
    collectionKey,
    published: false,
    externalId: lesson.id,
  };
}

function chunkForLesson(lesson: MentorLesson): KnowledgeChunkDraft {
  return {
    chunkIndex: 0,
    locator: lesson.id,
    content: lesson.content,
    authorityLayer: "B",
    approvalStatus: "validation_required",
    retrievalPermission: "admin_only",
    contentType: `mentor-${lesson.category}`,
    topicTags: [lesson.module, lesson.category, lesson.stage],
    ruleIds: [],
    metadata: {
      id: lesson.id,
      source: lesson.source,
      version: lesson.version,
      category: lesson.category,
      module: lesson.module,
      stage: lesson.stage,
      publish: lesson.publish,
      language: lesson.language,
      sha256: lesson.sha256,
    },
  };
}

async function supersedeEarlierCopies(
  pool: Pool,
  lesson: MentorLesson,
  collectionKey: string,
): Promise<void> {
  const family = `${collectionKey.split("-")[0]}-`;
  await pool.query(
    `WITH earlier AS (
       UPDATE knowledge_sources
       SET approval_status = 'superseded'
       WHERE module_code = $1
         AND external_id = $2
         AND collection_key LIKE $3 || '%'
         AND collection_key <> $4
       RETURNING id
     )
     UPDATE knowledge_chunks
     SET approval_status = 'superseded'
     WHERE source_id IN (SELECT id FROM earlier)`,
    [lesson.module, lesson.id, family, collectionKey],
  );
}

export interface SupplementImportResult {
  sourceCount: number;
  chunkCount: number;
}

export async function importSupplement(
  pool: Pool,
  lessons: MentorLesson[],
  collectionKey: string,
  relativePath: string,
  packageHash: string,
): Promise<SupplementImportResult> {
  const store = new IngestionStore(pool);
  const runId = await store.startRun();
  let chunkCount = 0;
  try {
    for (const lesson of lessons) {
      await supersedeEarlierCopies(pool, lesson, collectionKey);
      const result = await store.ingestSource({
        source: sourceForLesson(lesson, collectionKey, relativePath),
        fileHash: packageHash,
        chunks: [chunkForLesson(lesson)],
      });
      chunkCount += result.chunks;
    }
    await store.finishRun(runId, lessons.length, chunkCount);
    return { sourceCount: lessons.length, chunkCount };
  } catch (error) {
    await store.failRun(runId, error);
    throw error;
  }
}

export function packageHash(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}
