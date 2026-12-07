import type { ConversationSummary } from "../../domain/types.js";

export interface ConversationRow {
  id: string;
  title: string;
  created_at: Date;
  last_message_at: Date;
  message_count?: string;
}

export interface MessageRow {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: Date;
}

export const summaryColumns = `c.id, c.title, c.created_at, c.last_message_at,
  (SELECT COUNT(*) FROM messages mc WHERE mc.conversation_id = c.id)::text AS message_count`;

export function conversationSummary(row: ConversationRow): ConversationSummary {
  return {
    id: row.id,
    title: row.title,
    createdAt: row.created_at,
    lastMessageAt: row.last_message_at,
    messageCount: Number(row.message_count ?? 0),
  };
}
