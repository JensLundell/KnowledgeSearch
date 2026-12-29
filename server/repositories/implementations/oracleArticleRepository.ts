/* Map article operations to Oracle REST calls and reuse one authenticated reader per repository. */

import { SortOrder } from "../../../src/services/interfaces/articleService.js";
import { createOracleReader, type OracleReader } from "../../oracleClient.js";
import { articleDetail, searchHits, searchValues, suggestions } from "../articleResponses.js";
import type {
  ArticleDetail, IArticleRepository, SearchFilters, SearchFilterValues, SearchHit, SearchPage,
} from "../interfaces/articleRepository.js";

export function createOracleArticleRepository(): IArticleRepository {
  let reader: OracleReader | undefined;

  function client(): OracleReader {
    reader ??= createOracleReader();
    return reader;
  }

  return {
    async searchArticles(query: string, filters: SearchFilters, signal: AbortSignal): Promise<SearchPage> {
      const { limit, offset, sort, ...options }: SearchFilters = filters;
      const hits: SearchHit[] = searchHits(await client()("search", { query, options }, signal));
      // ORDS ranks by unrounded similarity. Only override that order for explicit user sorts.
      if (sort === SortOrder.Popularity) {
        hits.sort((a: SearchHit, b: SearchHit): number => b.viewCount - a.viewCount || a.id.localeCompare(b.id));
      } else if (sort === SortOrder.Date) {
        hits.sort((a: SearchHit, b: SearchHit): number => b.lastUpdated.localeCompare(a.lastUpdated) || a.id.localeCompare(b.id));
      }
      return { articles: hits.slice(offset, offset + limit), total: hits.length };
    },
    async suggestArticles(query: string, signal: AbortSignal): Promise<string[]> {
      return suggestions(await client()("suggest", { query }, signal));
    },
    async getArticle(id: string, signal: AbortSignal): Promise<ArticleDetail | null> {
      return articleDetail(id, await client()("article", { id }, signal));
    },
    async getSearchValues(signal: AbortSignal): Promise<SearchFilterValues> {
      return searchValues(await client()("values", {}, signal));
    },
  };
}
