/* Loads and validates mock articles, ranks and filters matches, and suggests article titles. */

import { filterArticles, matchingArticles, sortResults } from "../articleRanking";
import { isArticle } from "./responseValidation";
import { SortOrder, type Article, type IArticleService, type SearchOptions } from "../interfaces/articleService";

const MOCK_ERROR_QUERY_PARAM: string = "mockError";
const MOCK_ERROR_ENABLED: string = "1";
const MOCK_SEARCH_LATENCY_MS: number = 360;
const MOCK_SUGGESTION_LATENCY_MS: number = 90;
const MAX_SUGGESTIONS: number = 5;

async function fetchArticles(url: string, signal: AbortSignal): Promise<Article[]> {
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

async function loadArticles(url: string, signal: AbortSignal, latency: number): Promise<Article[]> {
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

  return fetchArticles(url, signal);
}

export function createArticleService(articlesUrl: string): IArticleService {
  // A reproducible, one-time failure for exercising the retry flow.
  let failNextSearch: boolean =
    new URLSearchParams(globalThis.location?.search).get(MOCK_ERROR_QUERY_PARAM) === MOCK_ERROR_ENABLED;

  async function searchArticles(query: string, options: SearchOptions, signal: AbortSignal): Promise<Article[]> {
    const articles: Article[] = await loadArticles(articlesUrl, signal, MOCK_SEARCH_LATENCY_MS);

    if (failNextSearch) {
      failNextSearch = false;
      throw new Error("The mock search service is temporarily unavailable.");
    }

    // The browser waits for both dates, while the API also supports one-sided ranges.
    const filters: SearchOptions = options.from && options.to ? options : { ...options, from: "", to: "" };
    return filterArticles(matchingArticles(articles, query), filters).sort(sortResults[options.sort]);
  }

  async function suggestArticles(query: string, signal: AbortSignal): Promise<string[]> {
    const articles: Article[] = await loadArticles(articlesUrl, signal, MOCK_SUGGESTION_LATENCY_MS);
    return matchingArticles(articles, query)
      .sort(sortResults[SortOrder.Relevance])
      .slice(0, MAX_SUGGESTIONS)
      .map(({ title }: Article): string => title);
  }

  return { searchArticles, suggestArticles };
}
