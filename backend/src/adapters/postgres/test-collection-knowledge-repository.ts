import type { Pool } from "pg";
import type { KnowledgeRetriever } from "../../domain/ports.js";
import type { ModelProvider } from "../../domain/ports.js";
import type { KnowledgeHit } from "../../domain/types.js";
import { SemanticLessonSelector } from "./semantic-lesson-selector.js";

interface StagingRow {
  id: string;
  sourceId: string;
  sourceTitle: string;
  sourceVersion: string;
  locator: string;
  authorityLayer: KnowledgeHit["authorityLayer"];
  content: string;
}

function termsFor(query: string): string[] {
  const stopWords = new Set([
    "a", "an", "and", "are", "can", "do", "does", "explain", "for", "how",
    "i", "in", "is", "it", "me", "my", "of", "on", "please", "that", "the",
    "this", "to", "what", "with", "you", "your",
  ]);
  return [...new Set(
    (query.toLowerCase().match(/[a-z0-9]+(?:\.[0-9]+)?/g) ?? [])
      .filter((term) => !stopWords.has(term))
      .slice(0, 16),
  )];
}

export class TestCollectionKnowledgeRepository implements KnowledgeRetriever {
  private readonly selector: SemanticLessonSelector;

  constructor(
    private readonly pool: Pool,
    private readonly collectionKey: string,
    private readonly published: KnowledgeRetriever,
    model: ModelProvider,
  ) {
    this.selector = new SemanticLessonSelector(pool, model);
  }

  async search(query: string, limit: number): Promise<KnowledgeHit[]> {
    const terms = termsFor(query);
    if (terms.length === 0) return [];
    const selectedIds = await this.selector.select(
      this.collectionKey,
      query,
      Math.min(8, limit),
    );
    const selected = selectedIds.length === 0
      ? []
      : (await this.pool.query<StagingRow>(
        `SELECT
           chunk.id,
           source.id AS "sourceId",
           source.title AS "sourceTitle",
           source.version AS "sourceVersion",
           chunk.locator,
           chunk.authority_layer AS "authorityLayer",
           chunk.content
         FROM knowledge_chunks chunk
         JOIN knowledge_sources source ON source.id = chunk.source_id
         WHERE source.collection_key = $1
           AND source.published = false
           AND source.approval_status = 'validation_required'
           AND chunk.approval_status = 'validation_required'
           AND chunk.retrieval_permission = 'admin_only'
           AND source.external_id = ANY($2::text[])
         ORDER BY array_position($2::text[], source.external_id)
         LIMIT $3`,
        [this.collectionKey, selectedIds, limit],
      )).rows;
    const staged = await this.pool.query<StagingRow>(
      `SELECT
         chunk.id,
         source.id AS "sourceId",
         source.title AS "sourceTitle",
         source.version AS "sourceVersion",
         chunk.locator,
         chunk.authority_layer AS "authorityLayer",
         chunk.content
       FROM knowledge_chunks chunk
       JOIN knowledge_sources source ON source.id = chunk.source_id
       WHERE source.collection_key = $1
         AND source.published = false
         AND source.approval_status = 'validation_required'
         AND chunk.approval_status = 'validation_required'
         AND chunk.retrieval_permission = 'admin_only'
         AND chunk.search_vector @@ to_tsquery('simple', $2)
         AND NOT (source.external_id = ANY($4::text[]))
       ORDER BY ts_rank_cd(chunk.search_vector, to_tsquery('simple', $2)) DESC,
         chunk.locator ASC
       LIMIT $3`,
      [
        this.collectionKey,
        terms.join(" | "),
        Math.max(limit - selected.length, 0),
        selectedIds,
      ],
    );
    const supplement = [...selected, ...staged.rows].slice(0, limit);
    const published = await this.published.search(
      query,
      Math.max(limit - supplement.length, 1),
    );
    const seen = new Set<string>();
    return [...supplement, ...published]
      .filter((hit) => {
        if (seen.has(hit.id)) return false;
        seen.add(hit.id);
        return true;
      })
      .slice(0, limit);
  }
}
