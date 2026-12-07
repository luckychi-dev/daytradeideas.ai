import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FileDeliveryStore } from "./delivery-store.js";
import { TelegramDeliveryQueue, type TelegramUpdateHandler } from "./delivery-queue.js";
import { buildTelegramServer } from "./server.js";

const directories: string[] = [];
const secret = "webhook-secret-for-delivery-tests";
const update = (id: number, chatId = 100) => ({
  update_id: id,
  message: {
    message_id: id, date: 1, from: { id: chatId, is_bot: false, first_name: "Test" },
    chat: { id: chatId, type: "private" }, text: "Private test question",
  },
});
function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => { resolve = done; });
  return { promise, resolve };
}
async function setup(handler: TelegramUpdateHandler = { handle: async () => {} }) {
  const directory = await mkdtemp(join(tmpdir(), "dtiai-delivery-"));
  directories.push(directory);
  const path = join(directory, "receipts.json");
  const store = await FileDeliveryStore.open(path);
  const warn = vi.fn();
  const queue = new TelegramDeliveryQueue(store, handler, warn);
  return { directory, path, store, queue, warn };
}
afterEach(async () => {
  await Promise.all(directories.splice(0).map((path) => rm(path, { recursive: true, force: true })));
});

describe("durable Telegram delivery", () => {
  it("acknowledges a webhook while speech is still running and ignores its retry", async () => {
    const speech = deferred();
    const handle = vi.fn(() => speech.promise);
    const f = await setup({ handle });
    const app = buildTelegramServer(f.queue, secret);
    const request = {
      method: "POST" as const, url: "/webhooks/telegram",
      headers: { "x-telegram-bot-api-secret-token": secret }, payload: update(1),
    };
    try {
      expect((await app.inject(request)).statusCode).toBe(200);
      expect((await app.inject(request)).statusCode).toBe(200);
      expect(handle).toHaveBeenCalledOnce();
      expect(f.store.pending()).toHaveLength(1);
    } finally {
      speech.resolve();
      await f.queue.close();
      await app.close();
    }
  });

  it("suppresses completed deliveries after a process restart", async () => {
    const f = await setup();
    await f.queue.handle(update(2));
    await f.queue.close();
    const handle = vi.fn(async () => {});
    const store = await FileDeliveryStore.open(f.path);
    const restarted = new TelegramDeliveryQueue(store, { handle }, f.warn);
    await restarted.handle(update(2));
    expect(handle).not.toHaveBeenCalled();
    await restarted.close();
  });

  it("resumes a persisted pending update after a restart", async () => {
    const f = await setup();
    await f.store.enqueue(update(3));
    const handle = vi.fn(async () => {});
    const recovered = new TelegramDeliveryQueue(await FileDeliveryStore.open(f.path), { handle }, f.warn);
    recovered.start();
    await recovered.close();
    expect(handle).toHaveBeenCalledWith(update(3));
  });

  it("preserves order for one chat while allowing another chat to proceed", async () => {
    const first = deferred();
    const handle = vi.fn<TelegramUpdateHandler["handle"]>(async (input) => {
      if ((input as { update_id: number }).update_id === 4) await first.promise;
    });
    const f = await setup({ handle });
    await f.queue.handle(update(4));
    await f.queue.handle(update(5));
    await f.queue.handle(update(6, 200));
    expect(handle.mock.calls.map(([input]) => (input as { update_id: number }).update_id))
      .toEqual([4, 6]);
    first.resolve();
    await vi.waitFor(() => expect(handle).toHaveBeenCalledTimes(3));
    expect(handle.mock.calls[2]?.[0]).toEqual(update(5));
    await f.queue.close();
  });

  it("does not repeatedly resend a failed delivery", async () => {
    const handle = vi.fn(async () => { throw new Error("Network unavailable"); });
    const f = await setup({ handle });
    await f.queue.handle(update(7));
    await vi.waitFor(() => expect(f.store.pending()).toHaveLength(0));
    await f.queue.handle(update(7));
    expect(handle).toHaveBeenCalledOnce();
    expect(JSON.stringify(f.warn.mock.calls)).not.toContain("Private test question");
    await f.queue.close();
  });

  it("removes message contents after delivery and protects the temporary inbox file", async () => {
    const f = await setup();
    await f.queue.handle(update(8));
    await f.queue.close();
    const text = await readFile(f.path, "utf8");
    expect(text).not.toContain("Private test question");
    expect(text).not.toContain("first_name");
    expect((await stat(f.path)).mode & 0o777).toBe(0o600);
  });

  it("rejects unauthenticated or malformed updates before persisting them", async () => {
    const f = await setup();
    const app = buildTelegramServer(f.queue, secret);
    const response = await app.inject({
      method: "POST", url: "/webhooks/telegram", payload: update(9),
    });
    expect(response.statusCode).toBe(401);
    const invalid = await app.inject({
      method: "POST", url: "/webhooks/telegram", payload: { message: "not an update" },
      headers: { "x-telegram-bot-api-secret-token": secret },
    });
    expect(invalid.statusCode).toBe(400);
    expect(f.store.pending()).toHaveLength(0);
    await f.queue.close();
    await app.close();
  });
});
