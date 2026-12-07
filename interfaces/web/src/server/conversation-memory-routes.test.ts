import Fastify from "fastify";
import { describe, expect, it, vi } from "vitest";
import type { WebBackendPort } from "./backend-client.js";
import { backend, testConversationId } from "./backend-test-fixture.js";
import { registerWebRoutes } from "./routes.js";
import { successfulSpeech } from "./speech-test-fixture.js";

async function setup(port: WebBackendPort) {
  const app = Fastify();
  await app.register(registerWebRoutes, {
    backend: port,
    sessionSecret: "s".repeat(32),
    secureCookie: false,
    telegramBotUrl: "https://t.me/jasonsenaibot",
    authLimiter: { consume: () => ({ allowed: true, retryAfterSeconds: 0 }) },
    speech: successfulSpeech,
  });
  const session = await app.inject({ method: "GET", url: "/api/session" });
  return {
    app,
    cookie: String(session.headers["set-cookie"]).split(";")[0] ?? "",
  };
}

describe("web conversation and memory routes", () => {
  it("loads a conversation with the cookie-derived Web identity", async () => {
    const conversationHistory = vi.fn<WebBackendPort["conversationHistory"]>(async () => ({
      conversation: {
        id: testConversationId,
        title: "Risk review",
        createdAt: "2026-12-07T00:00:00.000Z",
        lastMessageAt: "2026-12-07T01:00:00.000Z",
        messageCount: 0,
      },
      messages: [],
    }));
    const { app, cookie } = await setup(backend({
      authStatus: async () => "active",
      conversationHistory,
    }));
    const response = await app.inject({
      method: "GET",
      url: `/api/conversations/${testConversationId}/messages`,
      headers: { cookie },
    });

    expect(response.statusCode).toBe(200);
    expect(conversationHistory).toHaveBeenCalledWith(
      expect.objectContaining({ interfaceKind: "web" }),
      testConversationId,
    );
    expect(JSON.stringify(response.headers)).not.toContain("x-service-token");
    await app.close();
  });

  it("enables opt-in memory through the authenticated backend API", async () => {
    const enableMemory = vi.fn<WebBackendPort["enableMemory"]>(async () => {});
    const { app, cookie } = await setup(backend({
      authStatus: async () => "active",
      enableMemory,
    }));
    const response = await app.inject({
      method: "POST",
      url: "/api/memory/enable",
      headers: { cookie },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ enabled: true });
    expect(enableMemory).toHaveBeenCalledWith(
      expect.objectContaining({ interfaceKind: "web" }),
    );
    await app.close();
  });

  it("rejects an invalid conversation id before contacting the backend", async () => {
    const conversationHistory = vi.fn<WebBackendPort["conversationHistory"]>();
    const { app, cookie } = await setup(backend({
      authStatus: async () => "active",
      conversationHistory,
    }));
    const response = await app.inject({
      method: "GET",
      url: "/api/conversations/not-a-uuid/messages",
      headers: { cookie },
    });

    expect(response.statusCode).toBe(400);
    expect(conversationHistory).not.toHaveBeenCalled();
    await app.close();
  });
});
