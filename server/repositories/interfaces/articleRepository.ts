/* Define the data returned by read-only article stores, independently of HTTP and database drivers. */

import type { Article, ArticlePage, SearchOptions } from "../../../src/services/interfaces/articleService.js";
import type { SearchFilterValues } from "../../../src/services/interfaces/listOfValuesService.js";

export type SearchHit = Omit<Article, "content"> & { version: number; preview: string };
export type ArticleDetail = Pick<Article, "id" | "content">;
export type SearchFilters = Partial<SearchOptions> & { offset: number; limit: number };
export type SearchPage = ArticlePage<SearchHit>;
export type { SearchFilterValues };

export interface IArticleRepository {
  searchArticles(query: string, filters: SearchFilters, signal: AbortSignal): Promise<SearchPage>;
  suggestArticles(query: string, signal: AbortSignal): Promise<string[]>;
  getArticle(id: string, signal: AbortSignal): Promise<ArticleDetail | null>;
  getSearchValues(signal: AbortSignal): Promise<SearchFilterValues>;
}
