/* Handle request validation, ordering and HTTP responses for any read-only article repository. */

import { checkDates, Problem, queryFields, readBody, requireId, schema } from "./http.js";
import { SortOrder, type SearchOptions } from "../src/services/interfaces/articleService.js";
import type {
  ArticleDetail, IArticleRepository, SearchFilters, SearchHit,
} from "./repositories/interfaces/articleRepository.js";

type Search = { query: string; options?: Partial<SearchOptions>; pageSize?: number; interactionId?: string };
const parseSearch: (data: unknown) => Search = schema("NewSearch");
const minSuggestionLength: number = 2;
const maxSuggestionLength: number = 100;
const readMethods: string[] = ["GET", "HEAD"];

type Gateway = { fetch: (request: Request) => Promise<Response> };

export function createSearchGateway(prefix: string, repository: IArticleRepository): Gateway {
  async function search(request: Request, requestId: string): Promise<Response> {
    const body: Search = parseSearch(await readBody(request, "search"));
    if (body.pageSize !== undefined || body.interactionId !== undefined) {
      throw new Problem(422, "Demo search accepts query and options only.");
    }
    const { query, options = {} }: Search = body;
    checkDates(options.from ?? "", options.to ?? "", "/options/from");
    const tags: string[] = (options.tags ?? []).map((tag: string): string => tag.trim().toLowerCase());
    if (tags.includes("") || new Set(tags).size !== tags.length) throw new Problem(422, "Provide distinct nonblank tags.");
    const { sort, ...filters }: Partial<SearchOptions> = options;
    const criteria: SearchFilters = { ...filters, tags };
    let articles: SearchHit[] = await repository.searchArticles(query.trim(), criteria, request.signal);
    // Preserve the database's unrounded similarity ordering for relevance.
    if (sort === SortOrder.Popularity) {
      articles = articles.toSorted((a: SearchHit, b: SearchHit): number => b.viewCount - a.viewCount || a.id.localeCompare(b.id));
    } else if (sort === SortOrder.Date) {
      articles = articles.toSorted((a: SearchHit, b: SearchHit): number => b.lastUpdated.localeCompare(a.lastUpdated) || a.id.localeCompare(b.id));
    }
    return Response.json({ searchId: requestId, articles, total: articles.length, nextCursor: null });
  }

  async function dispatch(request: Request, requestId: string): Promise<Response> {
    const url: URL = new URL(request.url);
    const params: URLSearchParams = url.searchParams;
    params.delete("resource");
    params.delete("id");
    const [, resource, id]: string[] = url.pathname.slice(prefix.length).match(/^(search|suggestions|list-of-values|articles)(?:\/([^/]+))?\/?$/) ?? [];
    if (!url.pathname.startsWith(prefix) || !resource || (resource === "articles") !== Boolean(id)) throw new Problem(404, "Unknown endpoint.");
    if (resource === "search" ? request.method !== "POST" : !readMethods.includes(request.method)) {
      throw new Problem(405, "Method not allowed.");
    }
    if (resource === "suggestions") {
      queryFields(params, ["query"]);
      const query: string = params.get("query")?.trim() ?? "";
      if (query.length < minSuggestionLength || query.length > maxSuggestionLength) {
        throw new Problem(422, "Provide 2 to 100 characters.", "/query");
      }
      return Response.json(await repository.suggestArticles(query, request.signal));
    }
    if (resource === "articles") {
      queryFields(params, ["searchId"]);
      if (params.has("searchId")) requireId(params.get("searchId") ?? "");
      requireId(id);
      const article: ArticleDetail | null = await repository.getArticle(id, request.signal);
      if (!article) throw new Problem(404, "Article unavailable.");
      return Response.json(article);
    }
    queryFields(params, []);
    if (resource === "search") return search(request, requestId);
    return Response.json(await repository.getSearchValues(request.signal));
  }

  return {
    async fetch(request: Request): Promise<Response> {
      const requestId: string = "req_" + crypto.randomUUID();
      let response: Response;
      try {
        response = await dispatch(request, requestId);
      } catch (error: unknown) {
        const problem: Problem = error instanceof Problem ? error : new Problem(503, "Article search is unavailable. Try again later.");
        response = problem.response(requestId);
      }
      response.headers.set("Cache-Control", "no-store");
      response.headers.set("X-Request-Id", requestId);
      return request.method === "HEAD" ? new Response(null, response) : response;
    },
  };
}
