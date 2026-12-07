import { describe, expect, it } from "vitest";
import { WebBackendClient } from "./web-backend-client.js";
import { buildWebServer } from "./server.js";
import { successfulSpeech } from "./speech-test-fixture.js";

describe("web server CORS", () => {
  it("allows authenticated memory edits and deletion from the public web origin", async () => {
    const app = buildWebServer({
      backend: new WebBackendClient("http://127.0.0.1:1", "test-token"),
      sessionSecret: "s".repeat(32),
      secureCookie: false,
      telegramBotUrl: "https://t.me/jasonsenaibot",
      webPublicUrl: "https://ai.daytradeideas.co.uk",
      authLimiter: { consume: () => ({ allowed: true, retryAfterSeconds: 0 }) },
      speech: successfulSpeech,
    });
    const response = await app.inject({
      method: "OPTIONS",
      url: "/api/memory/items/00000000-0000-4000-8000-000000000001",
      headers: {
        origin: "https://ai.daytradeideas.co.uk",
        "access-control-request-method": "PATCH",
      },
    });

    expect(response.statusCode).toBe(204);
    expect(response.headers["access-control-allow-methods"]).toContain("PATCH");
    expect(response.headers["access-control-allow-methods"]).toContain("DELETE");
    await app.close();
  });
});
