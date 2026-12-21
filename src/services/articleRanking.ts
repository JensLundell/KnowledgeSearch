/* Shares text scoring, filtering and sort comparisons between browser mocks and the demo API. */

import type { Article, SearchOptions, SortOrder } from "./interfaces/articleService";

const SEARCH_TERM_WEIGHT: { title: number; keywords: number; body: number; noMatch: number } = {
  title: 3,
  keywords: 2,
  body: 1,
  noMatch: 0,
};

const MAX_RELEVANCE_SCORE: number = 100;
const QUERY_RELEVANCE_SHARE: number = 0.75;
const BASE_RELEVANCE_SHARE: number = 1 - QUERY_RELEVANCE_SHARE;

export function matchingArticles(articles: Article[], query: string): Article[] {
  const terms: string[] = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return articles;

  return articles.flatMap((article: Article): Article[] => {
    const title: string = article.title.toLowerCase();
    const keywords: string = [article.category, ...article.tags].join(" ").toLowerCase();
    const body: string = article.content.toLowerCase();
    const weights: number[] = terms.map((term: string): number => {
      if (title.includes(term)) return SEARCH_TERM_WEIGHT.title;
      if (keywords.includes(term)) return SEARCH_TERM_WEIGHT.keywords;
      if (body.includes(term)) return SEARCH_TERM_WEIGHT.body;
      return SEARCH_TERM_WEIGHT.noMatch;
    });
    if (weights.includes(SEARCH_TERM_WEIGHT.noMatch)) return [];

    const totalMatchWeight: number = weights.reduce((total: number, weight: number): number => total + weight, 0);
    const matchStrength: number = totalMatchWeight / (terms.length * SEARCH_TERM_WEIGHT.title);
    const relevanceScore: number = Math.round(
      MAX_RELEVANCE_SCORE * (
        matchStrength * QUERY_RELEVANCE_SHARE +
        (article.relevanceScore / MAX_RELEVANCE_SCORE) * BASE_RELEVANCE_SHARE
      ),
    );
    return [{ ...article, relevanceScore }];
  });
}

export const sortResults: Record<SortOrder, (a: Article, b: Article) => number> = {
  relevance: (a: Article, b: Article): number => b.relevanceScore - a.relevanceScore,
  date: (a: Article, b: Article): number => b.lastUpdated.localeCompare(a.lastUpdated),
  popularity: (a: Article, b: Article): number => b.viewCount - a.viewCount,
};

export function filterArticles(articles: Article[], options: SearchOptions): Article[] {
  const selectedTags: string[] = options.tags.map((tag: string): string => tag.trim().toLowerCase());
  return articles.filter(({ category, lastUpdated, tags }: Article): boolean =>
    (!options.category || category === options.category) &&
    selectedTags.every((tag: string): boolean => tags.some((value: string): boolean => value.toLowerCase() === tag)) &&
    (!options.from || lastUpdated >= options.from) &&
    (!options.to || lastUpdated <= options.to),
  );
}
