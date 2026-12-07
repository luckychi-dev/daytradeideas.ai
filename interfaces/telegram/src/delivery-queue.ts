import type { DeliveryStore } from "./delivery-store.js";
import { telegramUpdateSchema, type TelegramUpdate } from "./update-schema.js";

export interface TelegramUpdateHandler {
  handle(update: unknown): Promise<void>;
}

export class TelegramDeliveryQueue implements TelegramUpdateHandler {
  private readonly active = new Map<number, Promise<void>>();
  private readonly attempted = new Set<number>();
  private readonly chats = new Set<string>();
  private closed = false;

  constructor(
    private readonly store: DeliveryStore,
    private readonly handler: TelegramUpdateHandler,
    private readonly warn: (data: unknown, message: string) => void,
    private readonly concurrency = 4,
  ) {}

  async handle(input: unknown): Promise<void> {
    if (this.closed) throw new Error("Telegram delivery is shutting down.");
    const update = telegramUpdateSchema.parse(input);
    if (await this.store.enqueue(update)) this.start();
  }

  start(): void {
    if (this.closed) return;
    for (const update of this.store.pending()) {
      if (this.active.size >= this.concurrency) break;
      const key = this.chatKey(update);
      if (this.attempted.has(update.update_id) || this.chats.has(key)) continue;
      this.attempted.add(update.update_id);
      this.chats.add(key);
      const task = this.deliver(update).finally(() => {
        this.active.delete(update.update_id);
        this.chats.delete(key);
        this.start();
      });
      this.active.set(update.update_id, task);
    }
  }

  async close(): Promise<void> {
    this.closed = true;
    await Promise.allSettled(this.active.values());
  }

  private async deliver(update: TelegramUpdate): Promise<void> {
    try {
      await this.handler.handle(update);
    } catch (error) {
      this.warn({ errorName: error instanceof Error ? error.name : "Error" },
        "Telegram update failed; automatic replay is suppressed.");
    }
    try {
      // Drop the temporary message payload; retain only the deduplication receipt.
      await this.store.complete(update.update_id);
    } catch (error) {
      this.warn({ errorName: error instanceof Error ? error.name : "Error" },
        "Telegram delivery receipt could not be saved.");
    }
  }

  private chatKey(update: TelegramUpdate): string {
    const chat = update.message?.chat ?? update.callback_query?.message?.chat;
    return chat ? String(chat.id) : `update:${update.update_id}`;
  }
}
