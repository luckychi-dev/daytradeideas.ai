import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { activeIdentity } from "./active-identity.js";
import { sendFailure } from "./route-error.js";
import type { WebRouteDependencies } from "./route-dependencies.js";

const conversationParams = z.object({ id: z.string().uuid() });

export async function registerWebConversationRoutes(
  app: FastifyInstance,
  dependencies: WebRouteDependencies,
): Promise<void> {
  app.get("/api/conversations", async (request, reply) => {
    try {
      const identity = await activeIdentity(
        dependencies,
        request.headers.cookie,
        reply,
      );
      return { conversations: await dependencies.backend.listConversations(identity) };
    } catch (error) {
      return sendFailure(reply, error);
    }
  });

  app.post("/api/conversations", async (request, reply) => {
    try {
      const identity = await activeIdentity(
        dependencies,
        request.headers.cookie,
        reply,
      );
      return { conversation: await dependencies.backend.createConversation(identity) };
    } catch (error) {
      return sendFailure(reply, error);
    }
  });

  app.get("/api/conversations/:id/messages", async (request, reply) => {
    const parsed = conversationParams.safeParse(request.params);
    if (!parsed.success) return reply.code(400).send({ error: "invalid_conversation" });
    try {
      const identity = await activeIdentity(
        dependencies,
        request.headers.cookie,
        reply,
      );
      return await dependencies.backend.conversationHistory(identity, parsed.data.id);
    } catch (error) {
      return sendFailure(reply, error);
    }
  });
}
