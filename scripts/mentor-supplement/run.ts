import { readFile, writeFile } from "node:fs/promises";
import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { BackendClient } from "../../interfaces/telegram/src/backend-client.js";
import { BackendTransport } from "../../interfaces/web/src/server/backend-transport.js";
import { chat } from "../../interfaces/web/src/server/web-backend-chat.js";
import {
  createConversation,
} from "../../interfaces/web/src/server/web-backend-conversations.js";
import { parseCsv } from "./csv.js";

interface Answer {
  text: string;
  retrievedIds: string[];
  conversationId?: string;
}

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

const phase = argument("phase");
const testsPath = argument("tests");
const outputPath = argument("output");
const only = new Set((argument("ids") ?? "").split(",").filter(Boolean));
if (!phase || !testsPath || !outputPath) {
  throw new Error("Provide --phase, --tests and --output.");
}

process.loadEnvFile(".env");
const baseUrl = process.env.SUPPLEMENT_BACKEND_URL ?? "http://127.0.0.1:3100";
const token = process.env.INTERFACE_SERVICE_TOKEN;
if (!token) throw new Error("INTERFACE_SERVICE_TOKEN is required.");

const webTransport = new BackendTransport(baseUrl, token);
const telegram = new BackendClient(baseUrl, token);
const table = parseCsv(await readFile(testsPath, "utf8"));
const results: Record<string, { website: Answer; telegram: Answer }> = {};

for (const [index, row] of table.rows.entries()) {
  const id = row.ID;
  const question = row.Question;
  if (!id || !question) throw new Error(`Invalid test row ${index + 2}.`);
  if (only.size > 0 && !only.has(id)) continue;
  const sequence = String(index + 1).padStart(2, "0");
  const suffix = `${phase}-${sequence}`;
  const webIdentity = {
    interfaceKind: "web" as const,
    externalUserId: `synthetic-web-${suffix}`,
    displayName: "Synthetic website member",
  };
  const webConversation = await createConversation(webTransport, webIdentity);
  const web = await chat(
    webTransport,
    webIdentity,
    question,
    `pti215-web-${suffix}`,
    webConversation.id,
  );
  const telegramIdentity = {
    interfaceKind: "telegram" as const,
    externalUserId: `synthetic-telegram-${suffix}`,
    displayName: "Synthetic Telegram member",
  };
  const telegramAnswer = await telegram.chat({
    identity: telegramIdentity,
    text: question,
    requestId: `pti215-telegram-${suffix}`,
  });
  results[id] = {
    website: {
      text: web.text,
      retrievedIds: web.sources.map((source) => source.locator),
      conversationId: web.conversationId,
    },
    telegram: {
      text: telegramAnswer.text,
      retrievedIds: telegramAnswer.sources.map((source) => source.locator),
    },
  };
  console.info(`${phase} ${id}: website ${web.sources.length} sources, Telegram ${telegramAnswer.sources.length} sources`);
}

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, JSON.stringify({ phase, results }, null, 2));
console.info(`Wrote ${table.rows.length} results to ${outputPath}.`);
