/* Shares text scoring, filtering and sort comparisons between browser mocks and the demo API. */

import type { Article, SearchOptions, SortOrder } from "./interfaces/articleService";

const SEARCH_TERM_WEIGHT: { title: number; keywords: number; body: number } = {
  title: 3,
  keywords: 2,
  body: 1,
};

const MAX_RELEVANCE_SCORE: number = 100;
const QUERY_RELEVANCE_SHARE: number = 0.75;
const BASE_RELEVANCE_SHARE: number = 1 - QUERY_RELEVANCE_SHARE;

// Each value contains the unique words in an indexed article, sorted without positions or counts.
export type ArticleTerms = Readonly<Record<string, string>>;

function normalize(text: string): string {
  return text.normalize("NFKC").toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u2010\u2011]/g, "-");
}

export function matchingArticles(articles: Article[], query: string, index?: ArticleTerms): Article[] {
  const terms: string[] = normalize(query).trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return articles;

  return articles.flatMap((article: Article): Article[] => {
    const title: string = normalize(article.title);
    const keywords: string = normalize([article.category, ...article.tags].join(" "));
    const body: string = normalize(article.content);
    const source: string | undefined = article.hasFullTextIndex ? index?.[article.id] : undefined;
    let matchedInSource: boolean = false;
    let totalMatchWeight: number = 0;
    for (const term of terms) {
      if (title.includes(term)) totalMatchWeight += SEARCH_TERM_WEIGHT.title;
      else if (keywords.includes(term)) totalMatchWeight += SEARCH_TERM_WEIGHT.keywords;
      else if (body.includes(term)) totalMatchWeight += SEARCH_TERM_WEIGHT.body;
      else if (source?.includes(term)) {
        matchedInSource = true;
        totalMatchWeight += SEARCH_TERM_WEIGHT.body;
      } else {
        return [];
      }
    }

    const matchStrength: number = totalMatchWeight / (terms.length * SEARCH_TERM_WEIGHT.title);
    const relevanceScore: number = Math.round(
      MAX_RELEVANCE_SCORE * (
        matchStrength * QUERY_RELEVANCE_SHARE +
        (article.relevanceScore / MAX_RELEVANCE_SCORE) * BASE_RELEVANCE_SHARE
      ),
    );
    return [{ ...article, relevanceScore, matchedInSource: matchedInSource || undefined }];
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
