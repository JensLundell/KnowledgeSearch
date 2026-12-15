/* Defines article data, search options and defaults, and the search and suggestion methods. */

export type Article = {
  id: string;
  title: string;
  content: string;
  category: string;
  tags: string[];
  relevanceScore: number;
  createdDate: string;
  lastUpdated: string;
  viewCount: number;
};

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

export interface IArticleService {
  searchArticles(query: string, options: SearchOptions, signal: AbortSignal): Promise<Article[]>;
  suggestArticles(query: string, signal: AbortSignal): Promise<string[]>;
}
