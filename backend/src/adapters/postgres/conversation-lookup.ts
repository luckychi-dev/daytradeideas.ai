import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import type { InterfaceKind } from "../../domain/types.js";
import type { ConversationRow } from "./conversation-records.js";

export async function getOrCreateConversation(
  pool: Pool,
  subscriberId: string,
  interfaceKind: InterfaceKind,
): Promise<string> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1 || ':' || $2))", [
      subscriberId,
      interfaceKind,
    ]);
    const selected = await client.query<ConversationRow>(
      `SELECT id FROM conversations
       WHERE subscriber_id = $1 AND interface_kind = $2
       ORDER BY last_message_at DESC LIMIT 1`,
      [subscriberId, interfaceKind],
    );
    let id = selected.rows[0]?.id;
    if (!id) {
      const inserted = await client.query<ConversationRow>(
        `INSERT INTO conversations (id, subscriber_id, interface_kind)
         VALUES ($1, $2, $3) RETURNING id`,
        [randomUUID(), subscriberId, interfaceKind],
      );
      id = inserted.rows[0]?.id;
    }
    if (!id) throw new Error("Conversation creation returned no row.");
    await client.query("COMMIT");
    return id;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
