-- A verified subscription may be used in more than one browser at the same time.
-- Telegram remains single-account because its external identity is the chat ID.
DROP INDEX IF EXISTS subscribers_web_email_unique_idx;
DROP INDEX IF EXISTS subscribers_web_wordpress_unique_idx;
