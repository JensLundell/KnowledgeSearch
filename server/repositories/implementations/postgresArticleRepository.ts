/* Query Neon for article data and rank each article by its best full-text and vector match. */

import { SortOrder } from "../../../src/services/interfaces/articleService.js";
import { createPostgresClient, type PostgresClient } from "../../postgresClient.js";
import { articleDetail, searchHits, searchValues, suggestions } from "../articleResponses.js";
import type {
  ArticleDetail, IArticleRepository, SearchFilters, SearchFilterValues, SearchPage,
} from "../interfaces/articleRepository.js";

type Row = Record<string, unknown>;
const suggestionLimit: number = 5;
const previewLength: number = 360;
const similarityThreshold: number = 0.32;
const keywordBonus: number = 0.15;

export function createPostgresArticleRepository(): IArticleRepository {
  async function getSearchValues(signal: AbortSignal): Promise<SearchFilterValues> {
    const { sql }: PostgresClient = createPostgresClient(signal);
    const [values]: Row[] = await sql`
      SELECT ARRAY(SELECT DISTINCT category FROM knowledge_search.articles ORDER BY category) AS categories,
             ARRAY(SELECT DISTINCT unnest(tags) AS tag FROM knowledge_search.articles ORDER BY tag) AS tags`;
    return searchValues(values);
  }

  async function getArticle(id: string, signal: AbortSignal): Promise<ArticleDetail | null> {
    const { sql }: PostgresClient = createPostgresClient(signal);
    const [article]: Row[] = await sql`SELECT id, content FROM knowledge_search.articles WHERE id = ${id}`;
    return articleDetail(id, article);
  }

  async function suggestArticles(query: string, signal: AbortSignal): Promise<string[]> {
    const { sql }: PostgresClient = createPostgresClient(signal);
    const term: string = query.toLowerCase();
    const matches: Row[] = await sql`
      SELECT DISTINCT title, starts_with(lower(title), ${term}) AS prefix
      FROM knowledge_search.articles
      WHERE strpos(lower(title), ${term}) > 0 OR strpos(lower(content), ${term}) > 0
      ORDER BY prefix DESC, title LIMIT ${suggestionLimit}`;
    return suggestions(matches.map((row: Row): unknown => row.title));
  }

  async function searchArticles(query: string, options: SearchFilters, signal: AbortSignal): Promise<SearchPage> {
    const { sql, cancellation }: PostgresClient = createPostgresClient(signal);
    let vector: string | null = null;
    if (query) {
      // Load the model runtime only when a PostgreSQL text search needs it.
      const { embed }: typeof import("../../embeddings.js") = await import("../../embeddings.js");
      vector = JSON.stringify(await embed(query));
      cancellation.throwIfAborted();
    }
    // Count distinct matching articles before limiting, even when the requested page is empty.
    const rows: Row[] = await sql`
      WITH question AS (
        SELECT plainto_tsquery('english', ${query}) AS keywords, ${vector}::vector AS embedding
      ), scored AS (
        SELECT a.id, p.passage_no, p.passage_text, p.terms @@ q.keywords AS keyword_match,
          CASE WHEN q.embedding IS NULL THEN a.relevance_score / 100.0
               ELSE 1 - (p.embedding <=> q.embedding)
                 + ${keywordBonus}::float * ts_rank_cd(p.terms, q.keywords, 32) END AS score
        FROM knowledge_search.articles a
        JOIN knowledge_search.passages p ON p.article_id = a.id
        CROSS JOIN question q
        WHERE a.category = coalesce(${options.category || null}::text, a.category)
          AND a.last_updated >= coalesce(${options.from || null}::date, a.last_updated)
          AND a.last_updated <= coalesce(${options.to || null}::date, a.last_updated)
          AND ARRAY(SELECT lower(tag) FROM unnest(a.tags) AS tag) @> ${options.tags ?? []}::text[]
      ), best AS (
        SELECT DISTINCT ON (id) id, score, passage_text FROM scored
        WHERE ${!query}::boolean OR keyword_match OR score >= ${similarityThreshold}
        ORDER BY id, score DESC, passage_no
      ), page_hits AS (
        SELECT a.id, a.version, a.title, a.category, a.tags, a.view_count AS "viewCount",
          to_char(a.created_date, 'YYYY-MM-DD') AS "createdDate",
          to_char(a.last_updated, 'YYYY-MM-DD') AS "lastUpdated",
          round(100 * greatest(0, least(1, b.score)))::integer AS "relevanceScore",
          left(b.passage_text, ${previewLength}) AS preview
        FROM best b JOIN knowledge_search.articles a USING (id)
        ORDER BY CASE WHEN ${options.sort === SortOrder.Popularity} THEN a.view_count END DESC,
                 CASE WHEN ${options.sort === SortOrder.Date} THEN a.last_updated END DESC,
                 CASE WHEN ${!options.sort || options.sort === SortOrder.Relevance} THEN b.score END DESC, a.id
        LIMIT ${options.limit} OFFSET ${options.offset}
      )
      SELECT (SELECT count(*)::integer FROM best) AS total,
             coalesce(json_agg(page_hits), '[]'::json) AS articles FROM page_hits`;
    const [page]: Row[] = rows;
    if (!page || typeof page.total !== "number") throw new Error("Invalid result count.");
    return { articles: searchHits(page.articles), total: page.total };
  }

  return { searchArticles, suggestArticles, getArticle, getSearchValues };
}
