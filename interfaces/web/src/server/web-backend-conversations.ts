import type {
  ConversationMessage,
  ConversationSummary,
  WebIdentity,
} from "./backend-client.js";
import {
  conversationHistorySchema,
  conversationListSchema,
  conversationSchema,
} from "./backend-schemas.js";
import type { BackendTransport } from "./backend-transport.js";

export async function listConversations(
  transport: BackendTransport,
  identity: WebIdentity,
): Promise<ConversationSummary[]> {
  const response = await transport.request("/v1/internal/conversations/list", { identity });
  return conversationListSchema.parse(await response.json()).conversations;
}

export async function createConversation(
  transport: BackendTransport,
  identity: WebIdentity,
): Promise<ConversationSummary> {
  const response = await transport.request("/v1/internal/conversations/create", { identity });
  return conversationSchema.parse(await response.json()).conversation;
}

export async function conversationHistory(
  transport: BackendTransport,
  identity: WebIdentity,
  conversationId: string,
): Promise<{ conversation: ConversationSummary; messages: ConversationMessage[] }> {
  const response = await transport.request("/v1/internal/conversations/history", {
    identity,
    conversationId,
    limit: 200,
  });
  return conversationHistorySchema.parse(await response.json());
}
