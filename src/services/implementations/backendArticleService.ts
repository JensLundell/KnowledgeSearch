/* Calls the same-origin search API, joins cursor pages and fetches full text only when opened. */

import type { BackendEndpoints } from "./mockEndpoints";
import type { ArticlePreview, IArticleService, SearchOptions } from "../interfaces/articleService";
import { hasArticleMetadata, isStringList } from "./responseValidation";

const PAGE_SIZE: number = 50;
const MAX_SUGGESTION_LENGTH: number = 100;
const JSON_TYPE: string = "application/json";

type Hit = Omit<ArticlePreview, "loadContent">;
type SearchPage = { searchId: string; articles: Hit[]; nextCursor: string | null };
type SearchBody = { query: string; options: Partial<SearchOptions>; pageSize?: number } | { cursor: string };

function isHit(value: unknown): value is Hit {
  return hasArticleMetadata(value) && "preview" in value && typeof value.preview === "string";
}

function isPage(value: unknown): value is SearchPage {
  if (!value || typeof value !== "object") return false;
  const page: Partial<SearchPage> = value;
  return typeof page.searchId === "string" && Boolean(page.searchId) &&
    Array.isArray(page.articles) && page.articles.every(isHit) &&
    (page.nextCursor === null || (typeof page.nextCursor === "string" && Boolean(page.nextCursor)));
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

export function createBackendArticleService({ backendRoot: root, paginated }: BackendEndpoints): IArticleService {
  async function loadContent(id: string, searchId: string, signal: AbortSignal): Promise<string> {
    const params: URLSearchParams = new URLSearchParams({ searchId });
    const data: unknown = await request(`${root}/articles/${encodeURIComponent(id)}?${params}`, signal);
    if (!data || typeof data !== "object" || !("id" in data) || data.id !== id ||
        !("content" in data) || typeof data.content !== "string") {
      throw new Error("The article response is invalid.");
    }
    return data.content;
  }

  async function searchArticles(query: string, options: SearchOptions, signal: AbortSignal): Promise<ArticlePreview[]> {
    const { category, tags, sort, from, to }: SearchOptions = options;
    const filters: Partial<SearchOptions> = { tags, sort };
    if (category) filters.category = category;
    if (from && to) {
      filters.from = from;
      filters.to = to;
    }

    let body: SearchBody = { query, options: filters, pageSize: paginated ? PAGE_SIZE : undefined };
    const results: ArticlePreview[] = [];
    const cursors: Set<string> = new Set();
    let searchId: string | undefined;
    // The results pane displays the entire ordered list, including matches beyond the first page.
    while (true) {
      const page: unknown = await request(root + "/search", signal, body);
      if (!isPage(page) || (searchId && page.searchId !== searchId)) throw new Error("Invalid search response.");
      const origin: string = page.searchId;
      searchId = origin;
      for (const hit of page.articles) {
        const id: string = hit.id;
        results.push({
          ...hit,
          loadContent: (detailSignal: AbortSignal): Promise<string> => loadContent(id, origin, detailSignal),
        });
      }
      if (page.nextCursor === null) return results;
      if (cursors.has(page.nextCursor)) throw new Error("Repeated search cursor.");
      cursors.add(page.nextCursor);
      body = { cursor: page.nextCursor };
    }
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
