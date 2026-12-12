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

export const categories: string[] = ["Account & Access", "Billing", "Orders", "Technical Support"];
export const ARTICLE_PARAGRAPH_SEPARATOR: string = "\n\n";

const ARTICLE_LOCALE: string = "en-US";
const ARTICLES_ENDPOINT: string = "api/articles.json";
const MOCK_ERROR_QUERY_PARAM: string = "mockError";
const MOCK_ERROR_ENABLED: string = "1";
const MOCK_SEARCH_LATENCY_MS: number = 360;
const MOCK_SUGGESTION_LATENCY_MS: number = 90;
const MAX_SUGGESTIONS: number = 5;

const SEARCH_TERM_WEIGHT: { title: number; keywords: number; body: number; noMatch: number } = {
  title: 3,
  keywords: 2,
  body: 1,
  noMatch: 0,
};

const MAX_RELEVANCE_SCORE: number = 100;
const QUERY_RELEVANCE_SHARE: number = 0.75;
const BASE_RELEVANCE_SHARE: number = 1 - QUERY_RELEVANCE_SHARE;

const dateFormatter: Intl.DateTimeFormat = new Intl.DateTimeFormat(ARTICLE_LOCALE, {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

const viewCountFormatter: Intl.NumberFormat = new Intl.NumberFormat(ARTICLE_LOCALE);

export function formatViewCount(value: number): string {
  return viewCountFormatter.format(value);
}

export function formatDate(value: string): string {
  return dateFormatter.format(new Date(value));
}

// A reproducible, one-time failure for exercising the retry flow.
let failNextSearch: boolean =
  new URLSearchParams(window.location.search).get(MOCK_ERROR_QUERY_PARAM) === MOCK_ERROR_ENABLED;

function isArticleDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value));
}

function isArticle(value: unknown): value is Article {
  if (typeof value !== "object" || value === null) return false;

  const article: Partial<Record<keyof Article, unknown>> = value;
  return typeof article.id === "string" &&
    typeof article.title === "string" &&
    typeof article.content === "string" &&
    typeof article.category === "string" &&
    Array.isArray(article.tags) &&
    article.tags.every((tag: unknown): boolean => typeof tag === "string") &&
    typeof article.relevanceScore === "number" && Number.isFinite(article.relevanceScore) &&
    isArticleDate(article.createdDate) &&
    isArticleDate(article.lastUpdated) &&
    typeof article.viewCount === "number" && Number.isFinite(article.viewCount);
}

async function fetchArticles(signal: AbortSignal): Promise<Article[]> {
  const url: string = `${import.meta.env.BASE_URL}${ARTICLES_ENDPOINT}`;
  const response: Response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal,
  });
  if (!response.ok) {
    throw new Error(`Article request failed (${response.status}).`);
  }

  const data: unknown = await response.json();
  signal.throwIfAborted();
  if (!Array.isArray(data) || !data.every(isArticle)) {
    throw new Error("The article response is invalid.");
  }
  return data;
}

async function loadArticles(signal: AbortSignal, latency: number): Promise<Article[]> {
  await new Promise<void>((resolve: (value: void | PromiseLike<void>) => void, reject: (reason: unknown) => void): void => {
    signal.throwIfAborted();
    const timer: number = window.setTimeout((): void => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, latency);

    function abort(): void {
      window.clearTimeout(timer);
      reject(signal.reason);
    }

    signal.addEventListener("abort", abort, { once: true });
  });

  return fetchArticles(signal);
}

function matchingArticles(articles: Article[], query: string): Article[] {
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

const sortResults: Record<SortOrder, (a: Article, b: Article) => number> = {
  [SortOrder.Relevance]: (a: Article, b: Article): number => b.relevanceScore - a.relevanceScore,
  [SortOrder.Date]: (a: Article, b: Article): number => b.lastUpdated.localeCompare(a.lastUpdated),
  [SortOrder.Popularity]: (a: Article, b: Article): number => b.viewCount - a.viewCount,
};

export type ArticleSearchResult = {
  articles: Article[];
  availableTags: string[];
};

export async function searchArticles(query: string, options: SearchOptions, signal: AbortSignal): Promise<ArticleSearchResult> {
  const articles: Article[] = await loadArticles(signal, MOCK_SEARCH_LATENCY_MS);

  if (failNextSearch) {
    failNextSearch = false;
    throw new Error("The mock search service is temporarily unavailable.");
  }

  const { from, to, tags }: SearchOptions = options;
  const selectedTags: string[] = tags.map((tag: string): string => tag.trim().toLowerCase());
  const results: Article[] = matchingArticles(articles, query)
    .filter(({ category, lastUpdated, tags: articleTags }: Article): boolean =>
      (!options.category || category === options.category) &&
      selectedTags.every((tag: string): boolean => articleTags.some((articleTag: string): boolean => articleTag.toLowerCase() === tag)) &&
      (!from || !to || (lastUpdated >= from && lastUpdated <= to)),
    )
    .sort(sortResults[options.sort]);
  const availableTags: string[] = [...new Set(articles.flatMap(({ tags }: Article): string[] => tags))]
    .sort((a: string, b: string): number => a.localeCompare(b));

  return { articles: results, availableTags };
}

export async function suggestArticles(query: string, signal: AbortSignal): Promise<string[]> {
  const articles: Article[] = await loadArticles(signal, MOCK_SUGGESTION_LATENCY_MS);
  return matchingArticles(articles, query)
    .sort(sortResults[SortOrder.Relevance])
    .slice(0, MAX_SUGGESTIONS)
    .map(({ title }: Article): string => title);
}
