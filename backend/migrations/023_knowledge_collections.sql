ALTER TABLE knowledge_sources
  ADD COLUMN IF NOT EXISTS collection_key text NOT NULL DEFAULT 'legacy',
  ADD COLUMN IF NOT EXISTS published boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS external_id text;

CREATE INDEX IF NOT EXISTS knowledge_sources_collection_idx
  ON knowledge_sources (collection_key, module_code, external_id);

CREATE INDEX IF NOT EXISTS knowledge_sources_published_idx
  ON knowledge_sources (published)
  WHERE published = true;
