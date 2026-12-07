import { describe, expect, it, vi } from "vitest";
import { CompanionService } from "./companion-service.js";
import type { ModelProvider } from "./ports.js";
import type { Subscriber } from "./types.js";
import type { TradeAssessmentService } from "./trade-assessment-service.js";

const subscriber: Subscriber = {
  id: "voice-test", interfaceKind: "web", externalUserId: "voice-test",
  status: "active", displayName: null, verifiedEmail: null, wordpressUserId: null,
  membershipStatus: null, accessExpiresAt: null, lastVerifiedAt: null,
};

describe("spoken companion answers", () => {
  it("keeps approved knowledge and the deterministic verdict in the spoken request", async () => {
    const answer = "NEEDS_INPUT. What is your planned stop?";
    const complete = vi.fn<ModelProvider["complete"]>(async () => ({
      text: answer, model: "test", inputTokens: 1, outputTokens: 1,
    }));
    const service = new CompanionService(
      {
        loadRecent: async () => ({ conversationId: "voice-test", turns: [] }),
        appendMessage: async () => {},
      },
      { search: async () => [{
        id: "rule", sourceId: "core", sourceTitle: "Approved controls",
        sourceVersion: "1", locator: "stop", authorityLayer: "A",
        content: "A stop order is mandatory. Minimum reward-to-risk is 1.5:1.",
      }] },
      { complete },
      { record: async () => {} },
      { historyLimit: 10, knowledgeLimit: 8, maxOutputTokens: 1200, voiceAnswerMaxWords: 55 },
      undefined,
      { analyze: async () => ({
        status: "NEEDS_INPUT", context: "Status: NEEDS_INPUT. Missing planned stop.",
      }) } as unknown as TradeAssessmentService,
    );
    const input = { subscriber, text: "Assess my entry", requestId: "voice-test" };
    const normal = await service.reply(input);
    const spoken = await service.reply({ ...input, responseStyle: "spoken" });
    const normalRequest = complete.mock.calls[0]![0];
    const spokenRequest = complete.mock.calls[1]![0];

    expect(spoken).toEqual(normal);
    expect(spoken.text).toBe(answer);
    expect(spokenRequest.maxOutputTokens).toBe(normalRequest.maxOutputTokens);
    expect(spokenRequest.messages.filter((message) =>
      !message.content.startsWith("This answer will be spoken aloud."),
    )).toEqual(normalRequest.messages);
    expect(spokenRequest.messages.at(-1)?.content).toBe(input.text);
    expect(spokenRequest.messages.map((message) => message.content).join("\n"))
      .toContain("Status: NEEDS_INPUT. Missing planned stop.");
    expect(spokenRequest.messages.at(-2)?.content).toContain("55 words");
    expect(spokenRequest.messages.at(-2)?.content).toContain("Never omit or weaken");
  });
});
