/* Loads mock articles and their full-text index for ranked searches and title suggestions. */

import type { ArticleEndpoints } from "./mockEndpoints";
import { filterArticles, matchingArticles, sortResults, type ArticleTerms } from "../articleRanking";
import { shareRequest } from "./sharedRequest";
import { isArticle } from "./responseValidation";
import { FIRST_PAGE, PAGE_SIZE, type ArticlePage, SortOrder, type Article, type IArticleService, type SearchOptions } from "../interfaces/articleService";

const MOCK_ERROR_QUERY_PARAM: string = "mockError";
const MOCK_ERROR_ENABLED: string = "1";
const MOCK_SEARCH_LATENCY_MS: number = 360;
const MOCK_SUGGESTION_LATENCY_MS: number = 90;
const MAX_SUGGESTIONS: number = 5;

async function fetchJson(url: string, signal: AbortSignal): Promise<unknown> {
  const response: Response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal,
  });
  if (!response.ok) {
    throw new Error(`Article request failed (${response.status}).`);
  }

  const data: unknown = await response.json();
  signal.throwIfAborted();
  return data;
}

function isArticleTerms(value: unknown, articles: Article[]): value is ArticleTerms {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return articles.every(({ id, hasFullTextIndex }: Article): boolean => {
    if (!hasFullTextIndex) return true;
    const words: unknown = (value as Record<string, unknown>)[id];
    return typeof words === "string" && words.length > 0;
  });
}

async function waitForMockLatency(signal: AbortSignal, latency: number): Promise<void> {
  await new Promise<void>((resolve: (value: void | PromiseLike<void>) => void, reject: (reason: unknown) => void): void => {
    signal.throwIfAborted();
    const timer: ReturnType<typeof setTimeout> = setTimeout((): void => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, latency);

    function abort(): void {
      clearTimeout(timer);
      reject(signal.reason);
    }

    signal.addEventListener("abort", abort, { once: true });
  });
}

export function createArticleService(endpoints: ArticleEndpoints): IArticleService {
  // A reproducible, one-time failure for exercising the retry flow.
  let failNextSearch: boolean =
    new URLSearchParams(globalThis.location?.search).get(MOCK_ERROR_QUERY_PARAM) === MOCK_ERROR_ENABLED;

  // Keep the static library for this service instance only. Failed or cancelled fetches can retry.
  let library: Article[] | undefined;
  let index: ArticleTerms | undefined;
  const termsUrl: string | undefined = endpoints.articleTerms;
  const loadIndex: ((signal: AbortSignal) => Promise<unknown>) | undefined = termsUrl
    ? shareRequest((signal: AbortSignal): Promise<unknown> => fetchJson(termsUrl, signal))
    : undefined;
  const loadLibrary: (signal: AbortSignal) => Promise<unknown> = shareRequest(
    (signal: AbortSignal): Promise<unknown> => fetchJson(endpoints.articles, signal),
  );

  async function loadArticles(signal: AbortSignal, latency: number): Promise<Article[]> {
    await waitForMockLatency(signal, latency);
    signal.throwIfAborted();
    if (library) return library;
    const articles: unknown = await loadLibrary(signal);
    signal.throwIfAborted();
    if (!Array.isArray(articles) || !articles.every(isArticle)) {
      throw new Error("The article response is invalid.");
    }
    if (endpoints.cacheArticles) library = articles;
    return articles;
  }

  async function matches(articles: Article[], query: string, signal: AbortSignal): Promise<Article[]> {
    // Browsing by filters alone needs no source text. Only the local library has a companion index.
    if (!index && loadIndex && query.trim() && articles.some((a: Article): boolean => Boolean(a.hasFullTextIndex))) {
      const data: unknown = await loadIndex(signal);
      signal.throwIfAborted();
      if (!isArticleTerms(data, library ?? articles)) throw new Error("The article search index is incomplete.");
      index = data;
    }
    return matchingArticles(articles, query, index);
  }

  async function searchArticles(query: string, options: SearchOptions, signal: AbortSignal, page: number = FIRST_PAGE): Promise<ArticlePage> {
    const articles: Article[] = await loadArticles(signal, MOCK_SEARCH_LATENCY_MS);

    if (failNextSearch) {
      failNextSearch = false;
      throw new Error("The mock search service is temporarily unavailable.");
    }

    // The browser waits for both dates, while the API also supports one-sided ranges.
    const filters: SearchOptions = options.from && options.to ? options : { ...options, from: "", to: "" };
    const filtered: Article[] = filterArticles(articles, filters);
    const ranked: Article[] = (await matches(filtered, query, signal)).sort(sortResults[options.sort]);
    const start: number = (page - FIRST_PAGE) * PAGE_SIZE;
    return { articles: ranked.slice(start, start + PAGE_SIZE), total: ranked.length };
  }

  async function suggestArticles(query: string, signal: AbortSignal): Promise<string[]> {
    const articles: Article[] = await loadArticles(signal, MOCK_SUGGESTION_LATENCY_MS);
    return (await matches(articles, query, signal))
      .sort(sortResults[SortOrder.Relevance])
      .slice(0, MAX_SUGGESTIONS)
      .map(({ title }: Article): string => title);
  }

  return { searchArticles, suggestArticles };
}
