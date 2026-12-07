import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { AccessService } from "../domain/access-service.js";
import type { ConversationHistoryRepository } from "../domain/ports.js";
import type { ConversationSummary, SubscriberIdentity } from "../domain/types.js";
import { identitySchema } from "./identity-schema.js";

const identityBody = z.object({ identity: identitySchema });
const historyBody = identityBody.extend({
  conversationId: z.string().uuid(),
  limit: z.number().int().min(1).max(200).default(200),
});

function summary(conversation: ConversationSummary) {
  return {
    id: conversation.id,
    title: conversation.title,
    createdAt: conversation.createdAt.toISOString(),
    lastMessageAt: conversation.lastMessageAt.toISOString(),
    messageCount: conversation.messageCount,
  };
}

export async function registerConversationHistoryRoutes(
  app: FastifyInstance,
  access: AccessService,
  conversations: ConversationHistoryRepository,
): Promise<void> {
  const subscriberFor = async (identity: SubscriberIdentity) => access.authorize(identity);

  app.post("/v1/internal/conversations/list", async (request, reply) => {
    const parsed = identityBody.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "invalid_request" });
    const subscriber = await subscriberFor(parsed.data.identity as SubscriberIdentity);
    if (!subscriber) return reply.code(403).send({ error: "subscriber_not_allowed" });
    const items = await conversations.list(subscriber.id, subscriber.interfaceKind);
    return { conversations: items.map(summary) };
  });

  app.post("/v1/internal/conversations/create", async (request, reply) => {
    const parsed = identityBody.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "invalid_request" });
    const subscriber = await subscriberFor(parsed.data.identity as SubscriberIdentity);
    if (!subscriber) return reply.code(403).send({ error: "subscriber_not_allowed" });
    const created = await conversations.create(subscriber.id, subscriber.interfaceKind);
    return { conversation: summary(created) };
  });

  app.post("/v1/internal/conversations/history", async (request, reply) => {
    const parsed = historyBody.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "invalid_request" });
    const subscriber = await subscriberFor(parsed.data.identity as SubscriberIdentity);
    if (!subscriber) return reply.code(403).send({ error: "subscriber_not_allowed" });
    const history = await conversations.history(
      subscriber.id,
      parsed.data.conversationId,
      parsed.data.limit,
    );
    if (!history) return reply.code(404).send({ error: "conversation_not_found" });
    return {
      conversation: summary(history.conversation),
      messages: history.messages.map((message) => ({
        id: message.id,
        role: message.role,
        content: message.content,
        createdAt: message.createdAt.toISOString(),
      })),
    };
  });
}
