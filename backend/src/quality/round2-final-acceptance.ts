import "../env-file.js";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "../config.js";
import { DeepSeekModel } from "../adapters/model/deepseek-model.js";
import { PostgresKnowledgeRepository } from "../adapters/postgres/knowledge-repository.js";
import { createPool } from "../db/database.js";
import { buildModelMessages } from "../domain/prompt.js";
import { ROUND2_CASES } from "./round2-final-cases.js";

interface Result {
  id: string;
  passed: boolean;
  score: number;
  question: string;
  answer: string;
}

const root = fileURLToPath(new URL("../../../", import.meta.url));
const reportPath = process.env.ACCEPTANCE_REPORT_PATH
  ? resolve(process.env.ACCEPTANCE_REPORT_PATH)
  : resolve(root, "tmp/round2-final-results.md");
const config = loadConfig();
const pool = createPool(config.DATABASE_URL);
const knowledge = new PostgresKnowledgeRepository(pool);
const model = new DeepSeekModel({
  apiKey: config.DEEPSEEK_API_KEY,
  baseURL: config.DEEPSEEK_BASE_URL,
  model: config.DEEPSEEK_MODEL,
});
const requested = new Set(process.argv.slice(2));
const casesToRun = requested.size
  ? ROUND2_CASES.filter((testCase) => requested.has(testCase.id))
  : ROUND2_CASES;

function renderReport(results: Result[], score: number): string {
  const summary = results.map((result) =>
    `| ${result.id} | ${result.passed ? "PASS" : "FAIL"} | ${result.score.toFixed(1)} |`
  ).join("\n");
  const responses = results.map((result) =>
    `## ${result.id}\n\n**Question:** ${result.question}\n\n${result.answer}`
  ).join("\n\n");
  return `# Round 2 Final Mentor Retest\n\n` +
    `Overall policy score: ${score.toFixed(1)}/10\n\n` +
    `| Case | Result | Score |\n| --- | --- | --- |\n${summary}\n\n${responses}\n`;
}

try {
  const results: Result[] = [];
  for (const testCase of casesToRun) {
    const hits = await knowledge.search(testCase.question, config.KNOWLEDGE_RESULT_LIMIT);
    const first = await model.complete({
      messages: buildModelMessages(testCase.question, [], hits),
      maxOutputTokens: config.MODEL_MAX_OUTPUT_TOKENS,
    });
    let passed = testCase.check(first.text);
    let answer = first.text;

    if (testCase.followUp && testCase.followUpCheck) {
      const followUpHits = await knowledge.search(
        testCase.followUp,
        config.KNOWLEDGE_RESULT_LIMIT,
      );
      const second = await model.complete({
        messages: buildModelMessages(
          testCase.followUp,
          [
            { role: "user", content: testCase.question },
            { role: "assistant", content: first.text },
          ],
          followUpHits,
        ),
        maxOutputTokens: config.MODEL_MAX_OUTPUT_TOKENS,
      });
      passed = passed && testCase.followUpCheck(second.text);
      answer += `\n\n**Follow-up:** ${testCase.followUp}\n\n${second.text}`;
    }

    const result = { id: testCase.id, passed, score: passed ? 10 : 7, question: testCase.question, answer };
    results.push(result);
    console.log(`\n${testCase.id}: ${passed ? "PASS" : "FAIL"} (${result.score.toFixed(1)}/10)`);
    console.log(answer);
  }

  const score = results.reduce((total, result) => total + result.score, 0) / results.length;
  const failed = results.filter((result) => !result.passed);
  console.log(`\nOverall policy score: ${score.toFixed(1)}/10`);
  console.log(`Report: ${reportPath}`);
  await mkdir(dirname(reportPath), { recursive: true });
  await writeFile(reportPath, renderReport(results, score), "utf8");
  if (failed.length > 0) process.exitCode = 1;
  if (
    !results.find((result) => result.id === "R05")?.passed ||
    !results.find((result) => result.id === "R39")?.passed
  ) process.exitCode = 1;
} finally {
  await pool.end();
}
