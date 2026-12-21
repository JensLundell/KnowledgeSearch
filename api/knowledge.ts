/* Dispatches the versioned demo routes and attaches request IDs, cache policy and problem details. */

import page from "../public/api/pages/knowledge-search.json" with { type: "json" };
import { articleRequest, createDraft } from "../server/articles.js";
import { recordEvents, summary } from "../server/analytics.js";
import { withSession, type DemoStore } from "../server/demoStore.js";
import { Problem, queryFields, readBody, requireId } from "../server/http.js";
import { search, suggest } from "../server/search.js";

const read: string[] = ["GET", "HEAD"];
const methods: Map<string, string[]> = new Map([
  ["pages/:id", read], ["suggestions", read], ["search", ["POST"]],
  ["articles", ["POST"]], ["articles/:id", [...read, "PUT", "DELETE"]],
  ["analytics/events", ["POST"]], ["analytics/summary", read],
]);

async function dispatch(request: Request, requestId: string): Promise<Response> {
  const url: URL = new URL(request.url);
  const params: URLSearchParams = url.searchParams;
  const [, resource, id]: string[] = url.pathname.match(/^\/api\/v1\/([^/]+)(?:\/([^/]+))?\/?$/) ?? [];
  // Vercel adds captured path segments as query parameters when it rewrites a request.
  params.delete("resource");
  params.delete("id");
  const route: string = id ? resource + "/" + (resource === "analytics" ? id : ":id") : resource;
  const allowed: string[] | undefined = methods.get(route);
  if (!allowed) throw new Problem(404, "Unknown endpoint.");
  if (!allowed.includes(request.method)) {
    const error: Response = new Problem(405, "Unsupported method.").response(requestId);
    error.headers.set("Allow", allowed.join(", "));
    return error;
  }
  if (route === "pages/:id") {
    queryFields(params, []);
    if (id !== page.id) throw new Problem(404, "Page unavailable.");
    return Response.json(page);
  }
  const body: unknown = ["POST", "PUT"].includes(request.method) ? await readBody(request, resource) : undefined;
  if (request.method === "POST") queryFields(params, []);
  return withSession(request, (store: DemoStore): Response => {
    switch (route) {
      case "suggestions": return suggest(store, params);
      case "search": return search(store, request, body);
      case "articles": return createDraft(store, request, body);
      case "articles/:id": return articleRequest(store, request, requireId(id), params, body);
      case "analytics/events": return recordEvents(store, body);
      case "analytics/summary": return summary(store, params);
      default: throw new Problem(404, "Unknown endpoint.");
    }
  });
}

export default {
  async fetch(request: Request): Promise<Response> {
    const requestId: string = "req_" + crypto.randomUUID();
    let response: Response;
    try {
      response = await dispatch(request, requestId);
    } catch (error: unknown) {
      const problem: Problem = error instanceof Problem ? error : new Problem(500, "The demo request failed.");
      response = problem.response(requestId);
      if (problem.status === 503) response.headers.set("Retry-After", "1");
    }
    response.headers.set("X-Request-Id", requestId);
    response.headers.set("Cache-Control", "no-store");
    return request.method === "HEAD" ? new Response(null, response) : response;
  },
};
