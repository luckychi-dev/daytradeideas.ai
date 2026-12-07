ALTER TABLE conversations
  ADD COLUMN IF NOT EXISTS title text NOT NULL DEFAULT 'New conversation';

ALTER TABLE messages
  ADD COLUMN IF NOT EXISTS model_content text;

ALTER TABLE conversations
  DROP CONSTRAINT IF EXISTS conversations_subscriber_id_interface_kind_key;

CREATE INDEX IF NOT EXISTS conversations_subscriber_recent_idx
  ON conversations (subscriber_id, interface_kind, last_message_at DESC);

CREATE INDEX IF NOT EXISTS conversations_subscriber_created_idx
  ON conversations (subscriber_id, created_at DESC);
