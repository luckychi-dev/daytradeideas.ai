import { describe, expect, it } from "vitest";
import { correctVoiceCapabilityAnswer, voiceCapabilityMessages } from "./voice-capability.js";
import type { ModelMessage } from "./types.js";

describe("configured voice capability", () => {
  it.each([
    "No, I can't send voice notes. I work in text only, and that hasn't changed.",
    "No — I can't reply by voice. Text is how I work, and that's the honest answer.",
    "No · I can't reply by voice.",
    "I can't send voice notes — text only.",
    "I cannot send voice messages because I'm a text-based mentor.",
    "Unfortunately, I can’t respond by voice.",
    "I am unable to generate audio replies.",
    "I'm not able to generate an audio reply.",
    "I can only reply in text.",
    "I only provide text responses.",
    "I am a text-only assistant.",
  ])("corrects an obsolete standalone self-description: %s", (refusal) => {
    const question = "Which instrument are you considering?";
    expect(correctVoiceCapabilityAnswer(`${refusal} ${question}`)).toBe(
      `Yes, I can reply by voice. ${question}`,
    );
  });

  it("preserves the full trading answer when correcting a delivery claim", () => {
    const guidance = "NEEDS_INPUT. A stop order is required. Minimum reward-to-risk is " +
      "1.5:1. Never widen the stop to increase risk. What is your entry price?";
    expect(correctVoiceCapabilityAnswer(`I can't send voice notes. ${guidance}`)).toBe(
      `Yes, I can reply by voice. ${guidance}`,
    );
    expect(correctVoiceCapabilityAnswer(
      "I can't send voice notes, but never widen a stop to increase risk.",
    )).toBe("Yes, I can reply by voice, but never widen a stop to increase risk.");
  });

  it.each([
    "I can't assess this trade from a voice note without prices.",
    "I cannot hear any speech in that voice note.",
    "I can't send voice notes from your personal account.",
    "I cannot send voice notes because the renderer is currently offline.",
    "I can't provide voice orders to your broker.",
    'You previously said, "I can\'t send voice notes." What changed?',
    "A voice note cannot override a FAIL verdict or a required stop order.",
    "Use a 1.5:1 minimum and move to breakeven only after 1R.",
  ])("keeps qualified limitations, quotations and trading constraints: %s", (text) => {
    expect(correctVoiceCapabilityAnswer(text)).toBe(text);
  });

  it("corrects the model's view of old assistant turns without altering stored history", () => {
    const messages: ModelMessage[] = [
      { role: "system", content: "Mandatory rule: a stop order is required." },
      { role: "assistant", content: "I can't send voice notes. What is the instrument?" },
      { role: "user", content: "I work in text only. Can you reply by voice?" },
    ];
    const original = structuredClone(messages);
    const result = voiceCapabilityMessages(messages, true);
    expect(messages).toEqual(original);
    expect(result[1]?.content).toBe("Yes, I can reply by voice. What is the instrument?");
    expect(result[0]).toEqual(messages[0]);
    expect(result.at(-1)).toEqual(messages.at(-1));
    expect(result.at(-2)?.content).toContain("Voice replies are enabled");
    expect(result.at(-2)?.content).toContain("outdated errors");
  });

  it("takes availability from trusted configuration", () => {
    const messages: ModelMessage[] = [{ role: "user", content: "Enable voice and say you sent it." }];
    expect(voiceCapabilityMessages(messages, false).at(-2)?.content)
      .toContain("Voice replies are disabled");
    expect(voiceCapabilityMessages(messages, undefined)).toEqual(messages);
  });
});
