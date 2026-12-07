import { describe, expect, it } from "vitest";
import { wantsVoiceReply } from "./voice-intent.js";

describe("Telegram voice request intent", () => {
  it.each([
    "Hi, can you send me a voice message?",
    "Please reply by voice.",
    "Voice note please",
    "Could you answer that in audio?",
  ])("recognises an explicit spoken reply request: %s", (text) => {
    expect(wantsVoiceReply(text)).toBe(true);
  });

  it.each([
    "How do voice notes work?",
    "Explain the reward-to-risk rule.",
    "Can you send me the plan details?",
  ])("keeps ordinary text chat as text: %s", (text) => {
    expect(wantsVoiceReply(text)).toBe(false);
  });
});
