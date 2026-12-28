/* Map article operations to Oracle REST calls and reuse one authenticated reader per repository. */

import { createOracleReader, type OracleReader } from "../../oracleClient.js";
import { articleDetail, searchHits, searchValues, suggestions } from "../articleResponses.js";
import type {
  ArticleDetail, IArticleRepository, SearchFilters, SearchFilterValues, SearchHit,
} from "../interfaces/articleRepository.js";

export function createOracleArticleRepository(): IArticleRepository {
  let reader: OracleReader | undefined;

  function client(): OracleReader {
    reader ??= createOracleReader();
    return reader;
  }

  return {
    async searchArticles(query: string, options: SearchFilters, signal: AbortSignal): Promise<SearchHit[]> {
      return searchHits(await client()("search", { query, options }, signal));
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
