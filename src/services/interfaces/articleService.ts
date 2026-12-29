/* Defines complete articles, on-demand search results, filters and the article service contract. */

export type Article = {
  id: string;
  title: string;
  content: string;
  hasFullTextIndex?: boolean;
  matchedInSource?: boolean;
  category: string;
  tags: string[];
  relevanceScore: number;
  createdDate: string;
  lastUpdated: string;
  viewCount: number;
};

export type ArticlePreview = Omit<Article, "content"> & {
  preview: string;
  loadContent: (signal: AbortSignal) => Promise<string>;
};

export type ArticleResult = Article | ArticlePreview;

export enum SortOrder {
  Relevance = "relevance",
  Date = "date",
  Popularity = "popularity",
}

export type SearchOptions = {
  category: string;
  tags: string[];
  from: string;
  to: string;
  sort: SortOrder;
};

export const defaultOptions: SearchOptions = {
  category: "",
  tags: [],
  from: "",
  to: "",
  sort: SortOrder.Relevance,
};

export const PAGE_SIZE: number = 20;
export const FIRST_PAGE: number = 1;
export type ArticlePage<T = ArticleResult> = { articles: T[]; total: number };

export interface IArticleService {
  searchArticles(query: string, options: SearchOptions, signal: AbortSignal, page?: number): Promise<ArticlePage>;
  suggestArticles(query: string, signal: AbortSignal): Promise<string[]>;
}
