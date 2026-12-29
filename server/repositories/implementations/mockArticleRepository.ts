/* Provide empty results for tests so each test can override only the operations it exercises. */

import type { ArticleDetail, IArticleRepository, SearchFilterValues, SearchPage } from "../interfaces/articleRepository.js";

export function createMockArticleRepository(): IArticleRepository {
  return {
    async searchArticles(): Promise<SearchPage> { return { articles: [], total: 0 }; },
    async suggestArticles(): Promise<string[]> { return []; },
    async getArticle(): Promise<ArticleDetail | null> { return null; },
    async getSearchValues(): Promise<SearchFilterValues> { return { categories: [], tags: [] }; },
  };
}
