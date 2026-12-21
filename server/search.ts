/* Ranks published articles, returns previews and holds a stable result order across cursor pages and retries. */

import { isDeepStrictEqual } from "node:util";
import type { Article, SearchOptions } from "../src/services/interfaces/articleService";
import { defaultOptions } from "../src/services/interfaces/articleService.js";
import { filterArticles, matchingArticles, sortResults } from "../src/services/articleRanking.js";
import { publishedArticles, publishedVersion } from "./articles.js";
import { snapshotLifetime, type DemoStore } from "./demoStore.js";
import { checkDates, idempotencyKey, Problem, queryFields, requireId, schema } from "./http.js";

type NewSearch = { query: string; options?: Partial<SearchOptions>; pageSize?: number; interactionId?: string };
type SearchBody = NewSearch | { cursor: string };
type Position = { searchId: string; offset: number };
type PageReceipt = Position & { body: SearchBody; nextCursor: string | null };
type Hit = Omit<Article, "content"> & { preview: string; version: number };
type Score = { id: string; score: number };
export type SearchRecord = {
  id: string;
  submitted: number;
  lastPage: number;
  hasText: boolean;
  interactionId?: string;
  hits: Score[];
  returned: number;
  pageSize: number;
};
const validateSearch: (value: unknown) => SearchBody = schema("SearchRequest");
const defaultPageSize: number = 10;
const maxPreview: number = 360;
const maxSuggestions: number = 5;
const minSuggestionLength: number = 2;
const maxSuggestionLength: number = 100;

function rank(articles: Article[], query: string, options: SearchOptions): Article[] {
  const compare: (a: Article, b: Article) => number = sortResults[options.sort];
  return filterArticles(matchingArticles(articles, query), options)
    .sort((a: Article, b: Article): number => compare(a, b) || a.id.localeCompare(b.id));
}

export function suggest(store: DemoStore, params: URLSearchParams): Response {
  queryFields(params, ["query", "limit", "interactionId"]);
  if (params.has("interactionId")) requireId(params.get("interactionId") ?? "");
  const query: string = params.get("query")?.trim() ?? "";
  const limit: string = params.get("limit") ?? String(maxSuggestions);
  if (query.length < minSuggestionLength || query.length > maxSuggestionLength) {
    throw new Problem(422, "Provide 2 to 100 characters.", "/query");
  }
  if (!/^\d+$/.test(limit) || Number(limit) < 1 || Number(limit) > maxSuggestions) {
    throw new Problem(422, "Limit must be between 1 and 5.", "/limit");
  }
  const titles: Set<string> = new Set(rank(publishedArticles(store), query, defaultOptions)
    .map((article: Article): string => article.title));
  return Response.json([...titles].slice(0, Number(limit)));
}

function preview(content: string, query: string): string {
  const terms: string[] = query.toLowerCase().split(/\s+/).filter(Boolean);
  const paragraphs: string[] = content.split(/\n\s*\n/);
  let best: string = paragraphs[0];
  let matches: number = 0;
  for (const paragraph of paragraphs) {
    const text: string = paragraph.toLowerCase();
    const count: number = terms.filter((term: string): boolean => text.includes(term)).length;
    if (count > matches) {
      matches = count;
      best = paragraph;
    }
  }
  return best.slice(0, maxPreview);
}

function startSearch(store: DemoStore, body: NewSearch, library: Article[]): Position {
  const options: SearchOptions = { ...defaultOptions, ...body.options };
  checkDates(options.from, options.to, "/options/from");
  const tags: string[] = options.tags.map((tag: string): string => tag.trim().toLowerCase());
  if (tags.includes("") || new Set(tags).size !== tags.length) throw new Problem(422, "Provide distinct nonblank tags.");
  const searchId: string = "srch_" + crypto.randomUUID();
  const record: SearchRecord = {
    id: searchId, submitted: store.now, lastPage: store.now, hasText: Boolean(body.query.trim()), interactionId: body.interactionId,
    pageSize: body.pageSize ?? defaultPageSize, returned: 0,
    hits: rank(library, body.query, options).map((article: Article): Score => ({ id: article.id, score: article.relevanceScore })),
  };
  store.put("search", searchId, record);
  store.put("terms", searchId, body.query, snapshotLifetime);
  return { searchId, offset: 0 };
}

function resume(store: DemoStore, cursor: string): Position {
  if (!/^cursor_[a-f0-9-]{36}$/.test(cursor)) throw new Problem(400, "Malformed cursor.");
  const position: Position | undefined = store.get<Position>("cursor", cursor);
  if (!position) throw new Problem(404, "Unknown cursor.");
  return position;
}

export function search(store: DemoStore, request: Request, data: unknown): Response {
  const key: string = idempotencyKey(request);
  const body: SearchBody = validateSearch(data);
  const retry: PageReceipt | undefined = store.get<PageReceipt>("searchKey", key);
  if (retry && !isDeepStrictEqual(retry.body, body)) throw new Problem(409, "Search key already used for different input.");
  const library: Article[] = publishedArticles(store);
  const { searchId, offset }: Position = retry ?? ("cursor" in body
    ? resume(store, body.cursor) : startSearch(store, body, library));
  const record: SearchRecord | undefined = store.get<SearchRecord>("search", searchId);
  const query: string | undefined = store.get<string>("terms", searchId);
  const index: Map<string, Article> = new Map(library.map((article: Article): [string, Article] => [article.id, article]));
  if (!record || query === undefined || record.hits.some((hit: Score): boolean => !index.has(hit.id))) {
    throw new Problem(410, "Search results expired or changed. Start a new search.");
  }

  const total: number = record.hits.length;
  const end: number = Math.min(total, offset + record.pageSize);
  const articles: Hit[] = record.hits.slice(offset, end).map(({ id, score }: Score): Hit => {
    const { content, ...article }: Article = index.get(id)!;
    return { ...article, version: publishedVersion, relevanceScore: score, preview: preview(content, query) };
  });
  const availableTags: string[] = [...new Set(record.hits.flatMap((hit: Score): string[] => index.get(hit.id)!.tags))].sort();
  const nextCursor: string | null = retry ? retry.nextCursor : end < total ? "cursor_" + crypto.randomUUID() : null;
  if (!retry) {
    if (nextCursor) store.put("cursor", nextCursor, { searchId, offset: end });
    record.returned = Math.max(end, record.returned);
    record.lastPage = store.now;
    store.put("search", searchId, record);
    store.put("searchKey", key, { body, searchId, offset, nextCursor }, record.submitted + snapshotLifetime - store.now);
  }
  return Response.json({ searchId, articles, availableTags, total, nextCursor });
}
