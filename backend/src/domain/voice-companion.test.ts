import { describe, expect, it, vi } from "vitest";
import { CompanionService } from "./companion-service.js";
import type { ConversationRepository, ModelProvider } from "./ports.js";
import type { Subscriber } from "./types.js";
import type { TradeAssessmentService } from "./trade-assessment-service.js";

const subscriber: Subscriber = {
  id: "voice-regression", interfaceKind: "telegram", externalUserId: "voice-regression",
  status: "active", displayName: null, verifiedEmail: null, wordpressUserId: null,
  membershipStatus: null, accessExpiresAt: null, lastVerifiedAt: null,
};

describe("voice capability in the shared mentor service", () => {
  it.each(["telegram", "web"] as const)("corrects and stores spoken %s answers safely", async (interfaceKind) => {
    const appendMessage = vi.fn<ConversationRepository["appendMessage"]>(async () => {});
    const complete = vi.fn<ModelProvider["complete"]>(async () => ({
      text: "No, I can't send voice notes. I work in text only, and that hasn't changed. " +
        "NEEDS_INPUT. Never widen your stop to increase risk. What is the planned entry?",
      model: "test", inputTokens: 10, outputTokens: 15,
    }));
    const service = new CompanionService(
      {
        loadRecent: async () => ({ conversationId: "voice-regression", turns: [
          { role: "assistant", content: "No, I can't reply by voice." },
        ] }),
        appendMessage,
      },
      { search: async () => [] }, { complete }, { record: async () => {} },
      { historyLimit: 10, knowledgeLimit: 8, maxOutputTokens: 500, voiceOutputEnabled: true },
      undefined,
      { analyze: async () => ({
        status: "NEEDS_INPUT", context: "Status: NEEDS_INPUT. Missing entry price.",
      }) } as unknown as TradeAssessmentService,
    );
    const result = await service.reply({
      subscriber: { ...subscriber, interfaceKind },
      text: "I'm thinking about my setup. Can you reply by voice now?",
      requestId: "voice-regression", responseStyle: "spoken",
    });
    expect(result.text).toBe("Yes, I can reply by voice. NEEDS_INPUT. " +
      "Never widen your stop to increase risk. What is the planned entry?");
    expect(appendMessage).toHaveBeenLastCalledWith(
      "voice-regression", subscriber.id, "assistant", result.text,
    );
    const messages = complete.mock.calls[0]![0].messages;
    expect(messages.find((message) => message.role === "assistant")?.content)
      .toBe("Yes, I can reply by voice.");
    expect(messages.map((message) => message.content).join("\n"))
      .toContain("Status: NEEDS_INPUT. Missing entry price.");
    expect(complete).toHaveBeenCalledOnce();
  });

  it("keeps a text-only limitation when audio is disabled", async () => {
    const answer = "I can't send voice notes. What can I help with in text?";
    const service = new CompanionService(
      { loadRecent: async () => ({ conversationId: "disabled", turns: [] }),
        appendMessage: async () => {} },
      { search: async () => [] },
      { complete: async () => ({ text: answer, model: "test", inputTokens: 1, outputTokens: 1 }) },
      { record: async () => {} },
      { historyLimit: 10, knowledgeLimit: 8, maxOutputTokens: 500, voiceOutputEnabled: false },
    );
    expect((await service.reply({ subscriber, text: "Speak?", requestId: "disabled" })).text)
      .toBe(answer);
  });
});
