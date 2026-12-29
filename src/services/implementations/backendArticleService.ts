/* Calls the same-origin search API, requests one numbered page and fetches full text only when opened. */

import type { BackendEndpoints } from "./mockEndpoints";
import { FIRST_PAGE, PAGE_SIZE, type ArticlePage, type ArticlePreview, type IArticleService, type SearchOptions } from "../interfaces/articleService";
import { hasArticleMetadata, isStringList } from "./responseValidation";

const MAX_SUGGESTION_LENGTH: number = 100;
const JSON_TYPE: string = "application/json";

type Hit = Omit<ArticlePreview, "loadContent">;
type SearchPage = ArticlePage<Hit> & { searchId: string };
type SearchBody = { query: string; options: Partial<SearchOptions>; pageSize: number; page: number };

function isHit(value: unknown): value is Hit {
  return hasArticleMetadata(value) && "preview" in value && typeof value.preview === "string";
}

function isPage(value: unknown): value is SearchPage {
  if (!value || typeof value !== "object") return false;
  const page: Partial<SearchPage> = value;
  return typeof page.searchId === "string" && Boolean(page.searchId) &&
    Array.isArray(page.articles) && page.articles.length <= PAGE_SIZE && page.articles.every(isHit) &&
    typeof page.total === "number" && Number.isSafeInteger(page.total) && page.total >= page.articles.length;
}

async function request(url: string, signal: AbortSignal, body?: SearchBody): Promise<unknown> {
  signal.throwIfAborted();
  const response: Response = await fetch(url, {
    signal,
    method: body ? "POST" : "GET",
    headers: body
      ? { Accept: JSON_TYPE, "Content-Type": JSON_TYPE, "Idempotency-Key": crypto.randomUUID() }
      : { Accept: JSON_TYPE },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Article request failed (${response.status}).`);
  const data: unknown = await response.json();
  signal.throwIfAborted();
  return data;
}

export function createBackendArticleService({ backendRoot: root }: BackendEndpoints): IArticleService {
  async function loadContent(id: string, searchId: string, signal: AbortSignal): Promise<string> {
    const params: URLSearchParams = new URLSearchParams({ searchId });
    const data: unknown = await request(`${root}/articles/${encodeURIComponent(id)}?${params}`, signal);
    if (!data || typeof data !== "object" || !("id" in data) || data.id !== id ||
        !("content" in data) || typeof data.content !== "string") {
      throw new Error("The article response is invalid.");
    }
    return data.content;
  }

  async function searchArticles(query: string, options: SearchOptions, signal: AbortSignal, page: number = FIRST_PAGE): Promise<ArticlePage> {
    const { category, tags, sort, from, to }: SearchOptions = options;
    const filters: Partial<SearchOptions> = { tags, sort };
    if (category) filters.category = category;
    if (from && to) {
      filters.from = from;
      filters.to = to;
    }

    const data: unknown = await request(root + "/search", signal, { query, options: filters, page, pageSize: PAGE_SIZE });
    if (!isPage(data)) throw new Error("Invalid search response.");
    return {
      total: data.total,
      articles: data.articles.map((hit: Hit): ArticlePreview => ({
        ...hit,
        loadContent: (detailSignal: AbortSignal): Promise<string> => loadContent(hit.id, data.searchId, detailSignal),
      })),
    };
  }

  async function suggestArticles(query: string, signal: AbortSignal): Promise<string[]> {
    if (query.length > MAX_SUGGESTION_LENGTH) return [];
    const params: URLSearchParams = new URLSearchParams({ query });
    const data: unknown = await request(`${root}/suggestions?${params}`, signal);
    if (!isStringList(data)) throw new Error("Invalid suggestions response.");
    return data;
  }

  return { searchArticles, suggestArticles };
}
