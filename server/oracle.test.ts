/* Exercises the Oracle gateway and the real React service adapter with isolated ORDS responses. */

import { beforeEach, expect, it, vi } from "vite-plus/test";
import handler from "../api/oracle";
import { createServices } from "../src/services/serviceFactory";
import { defaultOptions, SortOrder, type ArticlePage, type ArticleResult } from "../src/services/interfaces/articleService";
import type { IServices } from "../src/services/interfaces/services";
import { createOracleReader, type OracleReader } from "./oracleClient";

const root: string = "https://oracle.example/ords/test/";
const sample: object = {
  id: "KB-022", version: 1, title: "Lost package", category: "Delivery", tags: ["Order tracking"],
  createdDate: "2026-01-01", lastUpdated: "2026-01-02", viewCount: 42, relevanceScore: 54,
  preview: "Check delivery details.",
};
const issueToken: () => Response = (): Response => Response.json({ access_token: "test-token", expires_in: 3600 });

function send(path: string, data?: unknown, method: string = data ? "POST" : "GET"): Promise<Response> {
  return handler.fetch(new Request("http://localhost/api/oracle/" + path, {
    method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
  }));
}

beforeEach((): void => {
  vi.stubEnv("ORACLE_ORDS_URL", root);
  vi.stubEnv("ORACLE_CLIENT_ID", "test-client");
  vi.stubEnv("ORACLE_CLIENT_SECRET", "test-secret");
  vi.stubGlobal("fetch", vi.fn());
});

it("rejects invalid requests and writes before contacting Oracle", async (): Promise<void> => {
  expect((await send("articles/KB-022", {}, "PUT")).status).toBe(405);
  expect((await send("articles/KB-022?tenant=other")).status).toBe(422);
  expect((await send("search", { query: "q", options: { tags: ["Tag", " tag"] } })).status).toBe(422);
  expect((await send("search", { query: "", options: { from: "2026-03-01", to: "2026-01-01" } })).status).toBe(422);
  expect((await send("search", { query: "q", operation: "delete" })).status).toBe(422);
  expect((await send("suggestions?query=x")).status).toBe(422);
  expect(fetch).not.toHaveBeenCalled();
});

it("requires private HTTPS settings even when the browser requests Oracle mode", (): void => {
  vi.stubEnv("ORACLE_ORDS_URL", "http://oracle.example/ords/test/");
  expect(createOracleReader).toThrow("Oracle search is unavailable");
  vi.stubEnv("ORACLE_ORDS_URL", root);
  vi.stubEnv("ORACLE_CLIENT_SECRET", "");
  expect(createOracleReader).toThrow("Oracle search is unavailable");
  expect(fetch).not.toHaveBeenCalled();
});

it("shares token acquisition, refreshes once on rejection and stops after the retry", async (): Promise<void> => {
  const read: OracleReader = createOracleReader();
  vi.mocked(fetch).mockResolvedValueOnce(issueToken()).mockResolvedValueOnce(Response.json([]))
    .mockResolvedValueOnce(Response.json([])).mockResolvedValueOnce(new Response(null, { status: 401 }))
    .mockResolvedValueOnce(issueToken()).mockResolvedValueOnce(new Response(null, { status: 401 }));
  await Promise.all([read("suggest"), read("values")]);
  expect(fetch).toHaveBeenCalledTimes(3);
  await expect(read("search")).rejects.toMatchObject({ status: 503 });
  expect(fetch).toHaveBeenCalledTimes(6);
});

it("uses the Oracle route from React for lookups, suggestions, filters, ranking and deferred full text", async (): Promise<void> => {
  vi.stubGlobal("location", { search: "?apiMode=oracle" });
  const operations: string[] = [];
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url: string = String(input);
    if (url.startsWith("/api/oracle/")) {
      expect(new Headers(init?.headers).has("Authorization")).toBe(false);
      const response: Response = await handler.fetch(new Request("http://localhost" + url, init));
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(await response.clone().text()).not.toContain("test-secret");
      return response;
    }
    if (url === root + "oauth/token") {
      expect(new Headers(init?.headers).get("Authorization")).toMatch(/^Basic /);
      expect(init?.body).toBe("grant_type=client_credentials");
      return issueToken();
    }
    expect(url).toBe(root + "kb-search/v1/query");
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer test-token");
    const body: { operation: string; options?: object; id?: string } = JSON.parse(String(init?.body));
    operations.push(body.operation);
    switch (body.operation) {
      case "values": return Response.json({ categories: ["Delivery"], tags: ["Order tracking"] });
      case "suggest": return Response.json(["Lost package"]);
      case "search":
        expect(body.options).toMatchObject({ category: "Delivery", tags: ["order tracking"] });
        return Response.json([sample, { ...sample, id: "KB-079", viewCount: 80 }]);
      case "article": return Response.json({ id: body.id, content: "Full instructions" });
      default: throw new Error("Unexpected operation");
    }
  });
  const services: IServices = createServices();
  const signal: AbortSignal = new AbortController().signal;
  expect((await services.listOfValuesService.getSearchValues(signal)).tags).toEqual(["Order tracking"]);
  expect(await services.articleService.suggestArticles("lost", signal)).toEqual(["Lost package"]);
  const { articles: results }: ArticlePage = await services.articleService.searchArticles("parcel never arrived", {
    ...defaultOptions, category: "Delivery", tags: ["Order tracking"], sort: SortOrder.Popularity,
  }, signal);
  expect(results.map((row: ArticleResult): string => row.id)).toEqual(["KB-079", "KB-022"]);
  expect(operations).toEqual(["values", "suggest", "search"]);
  const first: ArticleResult = results[0];
  if (!("loadContent" in first)) throw new Error("Expected a preview.");
  expect(await first.loadContent(signal)).toBe("Full instructions");
  expect(operations.at(-1)).toBe("article");
});

it("masks malformed responses and downstream errors without substituting local results", async (): Promise<void> => {
  vi.stubGlobal("fetch", async (input: RequestInfo | URL): Promise<Response> => {
    if (String(input).endsWith("oauth/token")) return issueToken();
    return Response.json([{ content: "private details" }]);
  });
  const response: Response = await send("search", { query: "refund" });
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain("private details");
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("private connection failure")));
  const failure: Response = await send("list-of-values");
  expect(failure.status).toBe(503);
  expect(await failure.text()).not.toContain("private connection failure");
});
