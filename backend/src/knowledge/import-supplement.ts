import "../env-file.js";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createPool } from "../db/database.js";
import { parseLessonJsonl } from "./lesson-import.js";
import { importSupplement, packageHash } from "./supplement-import.js";

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

const file = argument("file");
const collection = argument("collection");
const expected = Number(argument("expected-count") ?? "40");
const databaseUrl = process.env.SUPPLEMENT_IMPORT_DATABASE_URL;
if (!file || !collection || !databaseUrl) {
  throw new Error(
    "Provide --file, --collection and SUPPLEMENT_IMPORT_DATABASE_URL.",
  );
}
if (!Number.isInteger(expected) || expected < 1) {
  throw new Error("--expected-count must be a positive integer.");
}

const absolutePath = resolve(file);
const bytes = await readFile(absolutePath);
const lessons = parseLessonJsonl(bytes.toString("utf8"), expected);
const pool = createPool(databaseUrl);
try {
  const migration = await pool.query(
    "SELECT 1 FROM schema_migrations WHERE name = '023_knowledge_collections.sql'",
  );
  if (migration.rowCount !== 1) {
    throw new Error("Apply migration 023_knowledge_collections.sql first.");
  }
  const result = await importSupplement(
    pool,
    lessons,
    collection,
    `${collection}/lessons.jsonl`,
    packageHash(bytes),
  );
  const readback = await pool.query<{ distinct_ids: number; nonempty: number }>(
    `SELECT
       count(DISTINCT source.external_id)::int AS distinct_ids,
       count(*) FILTER (WHERE length(btrim(chunk.content)) > 0)::int AS nonempty
     FROM knowledge_sources source
     JOIN knowledge_chunks chunk ON chunk.source_id = source.id
     WHERE source.collection_key = $1
       AND source.published = false
       AND chunk.approval_status = 'validation_required'`,
    [collection],
  );
  const row = readback.rows[0];
  if (row?.distinct_ids !== expected || row.nonempty !== expected) {
    throw new Error("Readback did not confirm every inactive lesson.");
  }
  console.info(
    `Supplement staged: ${result.sourceCount} sources, ${result.chunkCount} chunks, ${row.distinct_ids} distinct IDs.`,
  );
} finally {
  await pool.end();
}
