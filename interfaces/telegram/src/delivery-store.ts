import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { z } from "zod";
import { telegramUpdateSchema, type TelegramUpdate } from "./update-schema.js";

const receiptSchema = z.object({
  id: z.number().int(),
  receivedAt: z.number(),
  update: telegramUpdateSchema.optional(),
});
type Receipt = z.infer<typeof receiptSchema>;

export interface DeliveryStore {
  enqueue(update: TelegramUpdate): Promise<boolean>;
  pending(): TelegramUpdate[];
  complete(id: number): Promise<void>;
}

export class FileDeliveryStore implements DeliveryStore {
  private receipts = new Map<number, Receipt>();
  private writes: Promise<unknown> = Promise.resolve();

  private constructor(private readonly path: string) {}

  static async open(path: string): Promise<FileDeliveryStore> {
    const store = new FileDeliveryStore(path);
    await mkdir(dirname(path), { recursive: true, mode: 0o700 });
    const json = await readFile(path, "utf8").catch((error: unknown) => {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return "[]";
      throw error;
    });
    const receipts = z.array(receiptSchema).parse(JSON.parse(json));
    store.receipts = new Map(receipts.map((receipt) => [receipt.id, receipt]));
    return store;
  }

  pending(): TelegramUpdate[] {
    return [...this.receipts.values()].flatMap((receipt) => receipt.update ? [receipt.update] : []);
  }

  enqueue(update: TelegramUpdate): Promise<boolean> {
    return this.mutate((receipts) => {
      if (receipts.has(update.update_id)) return false;
      receipts.set(update.update_id, { id: update.update_id, receivedAt: Date.now(), update });
      return true;
    });
  }

  async complete(id: number): Promise<void> {
    await this.mutate((receipts) => {
      const receipt = receipts.get(id);
      if (receipt) receipts.set(id, { id, receivedAt: receipt.receivedAt });
    });
  }

  private mutate<T>(change: (receipts: Map<number, Receipt>) => T): Promise<T> {
    const operation = this.writes.then(async () => {
      const cutoff = Date.now() - 48 * 60 * 60 * 1000;
      const next = new Map([...this.receipts].filter(([, r]) => r.update || r.receivedAt > cutoff));
      const result = change(next);
      const temporary = `${this.path}.next`;
      await writeFile(temporary, JSON.stringify([...next.values()]), { mode: 0o600 });
      await rename(temporary, this.path);
      this.receipts = next;
      return result;
    });
    this.writes = operation.catch(() => undefined);
    return operation;
  }
}
