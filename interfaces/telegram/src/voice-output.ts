import type { BackendClient } from "./backend-client.js";
import type { TelegramClient } from "./client.js";
import type { InterfaceIdentity } from "./backend-client.js";
import { startVoiceActivity } from "./voice-activity.js";

export interface VoiceOutputContext {
  backend: Pick<BackendClient, "synthesize">;
  client: Pick<TelegramClient, "sendMessage" | "sendVoice" | "sendTyping">;
  warn(data: unknown, message?: string): void;
}

export async function sendMentorVoice(
  context: VoiceOutputContext,
  chatId: number,
  requestId: string,
  identity: InterfaceIdentity,
  text: string,
  fallbackText: string,
): Promise<boolean> {
  const stopActivity = startVoiceActivity(context.client, chatId);
  try {
    const speech = await context.backend.synthesize({
      identity,
      requestId: `${requestId}-speech`,
      text,
    });
    await context.client.sendVoice(chatId, speech.audio, speech.mimeType, text);
    return true;
  } catch (error) {
    context.warn(
      { errorName: error instanceof Error ? error.name : "UnknownError" },
      "Telegram mentor voice output failed; falling back to text.",
    );
    await context.client.sendMessage(
      chatId,
      `Audio generation is unavailable just now. Here is the answer in text:\n\n${fallbackText}`,
    );
    return false;
  } finally {
    stopActivity();
  }
}
