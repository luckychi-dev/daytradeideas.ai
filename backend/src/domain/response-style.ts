import type { ModelMessage } from "./types.js";

export function spokenAnswerMessages(
  messages: ModelMessage[],
  maxWords: number,
): ModelMessage[] {
  const question = messages.at(-1);
  if (!question) return messages;
  return [
    ...messages.slice(0, -1),
    {
      role: "system",
      content: `This answer will be spoken aloud. Aim for ${maxWords} words in a few
complete, natural sentences. Give the useful answer immediately, without Markdown,
headings, a repeated question, or a long introduction. Cover each requested point
concisely. Preserve every applicable deterministic verdict, mandatory safeguard,
condition and missing-input question. Never omit or weaken those to meet the word
target; use more words when necessary. Do not invent facts or change the authority
of the approved knowledge. The spoken format changes presentation only.`,
    },
    question,
  ];
}
