/* Exposes only read operations for the Oracle demo, keeping ORDS credentials and raw responses server-side. */

import { checkDates, Problem, queryFields, readBody, requireId, schema } from "../server/http.js";
import { createOracleReader, oracleUnavailable, type OracleReader } from "../server/oracleClient.js";
import { SortOrder, type ArticlePreview, type SearchOptions } from "../src/services/interfaces/articleService.js";
import type { SearchFilterValues } from "../src/services/interfaces/listOfValuesService.js";

type Search = { query: string; options?: Partial<SearchOptions>; pageSize?: number; interactionId?: string };
type Hit = Omit<ArticlePreview, "loadContent"> & { version: number };
const parseSearch: (data: unknown) => Search = schema("NewSearch");
const parseHit: (data: unknown) => Hit = schema("SearchHit");
const parseValues: (data: unknown) => SearchFilterValues = schema("SearchFilterValues");
const parseSuggestions: (data: unknown) => string[] = schema("Suggestions");
const minSuggestionLength: number = 2;
const maxSuggestionLength: number = 100;
const readMethods: string[] = ["GET", "HEAD"];
let oracle: OracleReader | undefined;

function reader(): OracleReader {
  oracle ??= createOracleReader();
  return oracle;
}

// A malformed response from Oracle is a service failure, never an input error for the user.
function validated<T>(parse: (value: unknown) => T, data: unknown): T {
  try {
    return parse(data);
  } catch {
    throw oracleUnavailable();
  }
}

async function search(request: Request, requestId: string): Promise<Response> {
  const body: Search = parseSearch(await readBody(request, "search"));
  if (body.pageSize !== undefined || body.interactionId !== undefined) {
    throw new Problem(422, "Oracle demo search accepts query and options only.");
  }
  const { query, options = {} }: Search = body;
  checkDates(options.from ?? "", options.to ?? "", "/options/from");
  const tags: string[] = (options.tags ?? []).map((tag: string): string => tag.trim().toLowerCase());
  if (tags.includes("") || new Set(tags).size !== tags.length) throw new Problem(422, "Provide distinct nonblank tags.");
  const data: unknown = await reader()("search", { query: query.trim(), options: { ...options, tags } }, request.signal);
  if (!Array.isArray(data)) throw oracleUnavailable();
  const articles: Hit[] = data.map((item: unknown): Hit => {
    const hit: Hit = validated(parseHit, item);
    const { id, title, version, category, tags, createdDate, lastUpdated, viewCount, relevanceScore, preview }: Hit = hit;
    return { id, title, version, category, tags, createdDate, lastUpdated, viewCount, relevanceScore, preview };
  });
  // Preserve Oracle's unrounded similarity ordering for relevance.
  if (options.sort === SortOrder.Popularity) {
    articles.sort((a: Hit, b: Hit): number => b.viewCount - a.viewCount || a.id.localeCompare(b.id));
  } else if (options.sort === SortOrder.Date) {
    articles.sort((a: Hit, b: Hit): number => b.lastUpdated.localeCompare(a.lastUpdated) || a.id.localeCompare(b.id));
  }
  return Response.json({ searchId: requestId, articles, total: articles.length, nextCursor: null });
}

async function dispatch(request: Request, requestId: string): Promise<Response> {
  const url: URL = new URL(request.url);
  const params: URLSearchParams = url.searchParams;
  params.delete("resource");
  params.delete("id");
  const [, resource, id]: string[] = url.pathname.match(/^\/api\/oracle\/(search|suggestions|list-of-values|articles)(?:\/([^/]+))?\/?$/) ?? [];
  if (!resource || (resource === "articles") !== Boolean(id)) throw new Problem(404, "Unknown endpoint.");
  if (resource === "search" ? request.method !== "POST" : !readMethods.includes(request.method)) {
    throw new Problem(405, "Method not allowed.");
  }
  if (resource === "suggestions") {
    queryFields(params, ["query"]);
    const query: string = params.get("query")?.trim() ?? "";
    if (query.length < minSuggestionLength || query.length > maxSuggestionLength) {
      throw new Problem(422, "Provide 2 to 100 characters.", "/query");
    }
    return Response.json(validated(parseSuggestions, await reader()("suggest", { query }, request.signal)));
  }
  if (resource === "articles") {
    queryFields(params, ["searchId"]);
    if (params.has("searchId")) requireId(params.get("searchId") ?? "");
    requireId(id);
    const data: unknown = await reader()("article", { id }, request.signal);
    if (!data || typeof data !== "object" || !("id" in data) || data.id !== id ||
        !("content" in data) || typeof data.content !== "string") throw oracleUnavailable();
    return Response.json({ id, content: data.content });
  }
  queryFields(params, []);
  if (resource === "search") return search(request, requestId);
  const { categories, tags }: SearchFilterValues = validated(parseValues, await reader()("values", {}, request.signal));
  return Response.json({ categories, tags });
}

export default {
  async fetch(request: Request): Promise<Response> {
    const requestId: string = "req_" + crypto.randomUUID();
    let response: Response;
    try {
      response = await dispatch(request, requestId);
    } catch (error: unknown) {
      const problem: Problem = error instanceof Problem ? error : oracleUnavailable();
      response = problem.response(requestId);
    }
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("X-Request-Id", requestId);
    return request.method === "HEAD" ? new Response(null, response) : response;
  },
};
