import type { TelegramClient } from "./client.js";

export function startVoiceActivity(
  client: Pick<TelegramClient, "sendTyping">,
  chatId: number,
): () => void {
  let stopped = false;
  let pending = false;
  const refresh = () => {
    if (stopped || pending) return;
    pending = true;
    void client.sendTyping(chatId, "record_voice")
      .catch(() => undefined)
      .finally(() => { pending = false; });
  };
  refresh();
  const timer = setInterval(refresh, 4000);
  timer.unref();
  return () => { stopped = true; clearInterval(timer); };
}
