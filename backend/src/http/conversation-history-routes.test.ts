import Fastify from "fastify";
import { describe, expect, it, vi } from "vitest";
import type { AccessService } from "../domain/access-service.js";
import type { ConversationHistoryRepository } from "../domain/ports.js";
import type { Subscriber } from "../domain/types.js";
import { registerConversationHistoryRoutes } from "./conversation-history-routes.js";

const subscriber: Subscriber = {
  id: "subscriber-a",
  interfaceKind: "web",
  externalUserId: "browser-a",
  displayName: "Web visitor",
  status: "active",
  verifiedEmail: "member@example.com",
  wordpressUserId: 10,
  membershipStatus: "active",
  accessExpiresAt: null,
  lastVerifiedAt: null,
};

const conversationId = "00000000-0000-4000-8000-000000000001";

async function setup(historyResult: Awaited<ReturnType<ConversationHistoryRepository["history"]>>) {
  const conversations: ConversationHistoryRepository = {
    list: vi.fn(async () => []),
    create: vi.fn(async () => ({
      id: conversationId,
      title: "New conversation",
      createdAt: new Date("2026-12-07T00:00:00Z"),
      lastMessageAt: new Date("2026-12-07T00:00:00Z"),
      messageCount: 0,
    })),
    history: vi.fn(async () => historyResult),
  };
  const access = { authorize: vi.fn(async () => subscriber) } as unknown as AccessService;
  const app = Fastify();
  await app.register((instance) =>
    registerConversationHistoryRoutes(instance, access, conversations)
  );
  return { app, access, conversations };
}

describe("conversation history routes", () => {
  it("binds listing and creation to the authorised subscriber", async () => {
    const { app, access, conversations } = await setup(null);
    const identity = {
      interfaceKind: "web",
      externalUserId: "browser-a",
      displayName: "Web visitor",
    };
    const list = await app.inject({
      method: "POST",
      url: "/v1/internal/conversations/list",
      payload: { identity },
    });
    const create = await app.inject({
      method: "POST",
      url: "/v1/internal/conversations/create",
      payload: { identity },
    });

    expect(list.statusCode).toBe(200);
    expect(create.statusCode).toBe(200);
    expect(access.authorize).toHaveBeenCalledTimes(2);
    expect(conversations.list).toHaveBeenCalledWith("subscriber-a", "web");
    expect(conversations.create).toHaveBeenCalledWith("subscriber-a", "web");
    await app.close();
  });

  it("returns transcript messages only through the tenant-scoped repository call", async () => {
    const { app, conversations } = await setup({
      conversation: {
        id: conversationId,
        title: "Risk review",
        createdAt: new Date("2026-12-07T00:00:00Z"),
        lastMessageAt: new Date("2026-12-07T01:00:00Z"),
        messageCount: 1,
      },
      messages: [{
        id: "00000000-0000-4000-8000-000000000002",
        role: "user",
        content: "Review my risk",
        createdAt: new Date("2026-12-07T01:00:00Z"),
      }],
    });
    const response = await app.inject({
      method: "POST",
      url: "/v1/internal/conversations/history",
      payload: {
        identity: { interfaceKind: "web", externalUserId: "browser-a" },
        conversationId,
      },
    });

    expect(response.statusCode).toBe(200);
    expect(conversations.history).toHaveBeenCalledWith("subscriber-a", conversationId, 200);
    expect(response.json()).toMatchObject({
      messages: [{ content: "Review my risk", role: "user" }],
    });
    await app.close();
  });

  it("does not reveal a conversation outside the subscriber scope", async () => {
    const { app } = await setup(null);
    const response = await app.inject({
      method: "POST",
      url: "/v1/internal/conversations/history",
      payload: {
        identity: { interfaceKind: "web", externalUserId: "browser-a" },
        conversationId,
      },
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: "conversation_not_found" });
    await app.close();
  });
});
