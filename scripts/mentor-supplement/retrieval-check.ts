import { readFile } from "node:fs/promises";
import { DeepSeekModel } from "../../backend/src/adapters/model/deepseek-model.js";
import { PostgresKnowledgeRepository } from "../../backend/src/adapters/postgres/knowledge-repository.js";
import {
  TestCollectionKnowledgeRepository,
} from "../../backend/src/adapters/postgres/test-collection-knowledge-repository.js";
import { createPool } from "../../backend/src/db/database.js";
import { parseCsv } from "./csv.js";

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

const testsPath = argument("tests");
const only = argument("id");
const databaseUrl = process.env.SUPPLEMENT_PRIVATE_DATABASE_URL;
const apiKey = process.env.DEEPSEEK_API_KEY;
if (!testsPath || !databaseUrl || !apiKey) {
  throw new Error("Provide --tests, SUPPLEMENT_PRIVATE_DATABASE_URL and DEEPSEEK_API_KEY.");
}
process.loadEnvFile(".env");
const pool = createPool(databaseUrl);
const model = new DeepSeekModel({
  apiKey,
  baseURL: process.env.DEEPSEEK_BASE_URL ?? "https://api.deepseek.com",
  model: process.env.DEEPSEEK_MODEL ?? "deepseek-chat",
});
const retriever = new TestCollectionKnowledgeRepository(
  pool,
  "pti215-2026-12-20.1",
  new PostgresKnowledgeRepository(pool),
  model,
);
const table = parseCsv(await readFile(testsPath, "utf8"));
let checked = 0;
const failures: string[][] = [];
try {
  for (const row of table.rows) {
    const id = row.ID;
    if (!/^(?:PTI215|SEL|EXEC|COACH)/.test(id)) continue;
    if (only && id !== only) continue;
    checked += 1;
    const hits = await retriever.search(row.Question, 8);
    const ids = hits.map((hit) => hit.locator);
    if (!ids.includes(id)) failures.push([id, ids.join(" | ")]);
  }
} finally {
  await pool.end();
}
console.info(`Exact target retrieval: ${checked - failures.length}/${checked}.`);
for (const failure of failures) console.info(failure.join(": "));
if (failures.length > 0) process.exitCode = 1;
