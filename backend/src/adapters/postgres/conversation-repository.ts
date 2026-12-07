import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import type {
  ConversationHistoryRepository,
  ConversationRepository,
} from "../../domain/ports.js";
import type {
  ConversationContext,
  ConversationHistory,
  ConversationSummary,
  InterfaceKind,
} from "../../domain/types.js";
import {
  conversationSummary,
  summaryColumns,
  type ConversationRow,
  type MessageRow,
} from "./conversation-records.js";
import { getOrCreateConversation } from "./conversation-lookup.js";

export class PostgresConversationRepository
implements ConversationRepository, ConversationHistoryRepository {
  constructor(private readonly pool: Pool) {}

  async loadRecent(
    subscriberId: string,
    interfaceKind: InterfaceKind,
    limit: number,
    conversationId?: string,
  ): Promise<ConversationContext> {
    const selectedId = conversationId
      ? await this.assertConversation(subscriberId, interfaceKind, conversationId)
      : await getOrCreateConversation(this.pool, subscriberId, interfaceKind);
    const result = await this.pool.query<MessageRow>(
      `SELECT id, role, COALESCE(model_content, content) AS content, created_at
       FROM (
         SELECT id, role, content, model_content, created_at
         FROM messages
         WHERE conversation_id = $1
         ORDER BY created_at DESC
         LIMIT $2
       ) recent
       ORDER BY created_at ASC`,
      [selectedId, limit],
    );
    return {
      conversationId: selectedId,
      turns: result.rows.map(({ role, content }) => ({ role, content })),
    };
  }

  async appendMessage(
    conversationId: string,
    subscriberId: string,
    role: "user" | "assistant",
    content: string,
    options?: {
      modelContent?: string;
      title?: string;
    },
  ): Promise<void> {
    const client = await this.pool.connect();
    const titleSource = options?.title?.trim() || content;
    const title = titleSource.replace(/\s+/g, " ").trim().slice(0, 80);
    try {
      await client.query("BEGIN");
      const inserted = await client.query(
        `INSERT INTO messages (id, conversation_id, role, content, model_content)
         SELECT $1, id, $3, $4, $5
         FROM conversations
         WHERE id = $2 AND subscriber_id = $6`,
        [
          randomUUID(),
          conversationId,
          role,
          content,
          options?.modelContent ?? null,
          subscriberId,
        ],
      );
      if (inserted.rowCount !== 1) throw new Error("Conversation is outside tenant scope.");
      await client.query(
        `UPDATE conversations SET
           last_message_at = now(),
           title = CASE
             WHEN $3 = 'user' AND title = 'New conversation' THEN $4
             ELSE title
           END
         WHERE id = $1 AND subscriber_id = $2`,
        [conversationId, subscriberId, role, title],
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async list(
    subscriberId: string,
    interfaceKind: InterfaceKind,
  ): Promise<ConversationSummary[]> {
    const result = await this.pool.query<ConversationRow>(
      `SELECT ${summaryColumns}
       FROM conversations c
       WHERE c.subscriber_id = $1 AND c.interface_kind = $2
       ORDER BY c.last_message_at DESC`,
      [subscriberId, interfaceKind],
    );
    return result.rows.map(conversationSummary);
  }

  async create(
    subscriberId: string,
    interfaceKind: InterfaceKind,
  ): Promise<ConversationSummary> {
    const result = await this.pool.query<ConversationRow>(
      `INSERT INTO conversations (id, subscriber_id, interface_kind)
       VALUES ($1, $2, $3)
       RETURNING id, title, created_at, last_message_at`,
      [randomUUID(), subscriberId, interfaceKind],
    );
    const row = result.rows[0];
    if (!row) throw new Error("Conversation creation returned no row.");
    return conversationSummary({ ...row, message_count: "0" });
  }

  async history(
    subscriberId: string,
    conversationId: string,
    limit: number,
  ): Promise<ConversationHistory | null> {
    const conversationResult = await this.pool.query<ConversationRow>(
      `SELECT ${summaryColumns}
       FROM conversations c
       WHERE c.id = $1 AND c.subscriber_id = $2`,
      [conversationId, subscriberId],
    );
    const row = conversationResult.rows[0];
    if (!row) return null;
    const messages = await this.pool.query<MessageRow>(
      `SELECT id, role, content, created_at
       FROM (
         SELECT id, role, content, created_at
         FROM messages
         WHERE conversation_id = $1
         ORDER BY created_at DESC
         LIMIT $2
       ) recent
       ORDER BY created_at ASC`,
      [conversationId, limit],
    );
    return {
      conversation: conversationSummary(row),
      messages: messages.rows.map((message) => ({
        id: message.id,
        role: message.role,
        content: message.content,
        createdAt: message.created_at,
      })),
    };
  }

  private async assertConversation(
    subscriberId: string,
    interfaceKind: InterfaceKind,
    conversationId: string,
  ): Promise<string> {
    const result = await this.pool.query<ConversationRow>(
      `SELECT id FROM conversations
       WHERE id = $1 AND subscriber_id = $2 AND interface_kind = $3`,
      [conversationId, subscriberId, interfaceKind],
    );
    if (!result.rows[0]) throw new Error("Conversation is outside tenant scope.");
    return result.rows[0].id;
  }

}
