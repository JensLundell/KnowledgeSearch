/* Verifies the browser's backend wire format, pagination, deferred article reads and cancellation. */

import { expect, it, vi } from "vite-plus/test";
import { defaultOptions, type ArticlePage, type ArticlePreview, type ArticleResult, type IArticleService, type SearchOptions, SortOrder } from "../interfaces/articleService";
import { createServices } from "../serviceFactory";

const hit: Omit<ArticlePreview, "loadContent"> = {
  id: "KB-1", title: "Refunds", category: "Orders", tags: ["Returns"], preview: "A snippet",
  createdDate: "2026-01-01", lastUpdated: "2026-01-02", relevanceScore: 95, viewCount: 7,
};

function backend(): IArticleService {
  vi.stubGlobal("location", { search: "?apiMode=backend" });
  return createServices().articleService;
}

it("requests only the selected page and loads a selected article", async (): Promise<void> => {
  const service: IArticleService = backend();
  const signal: AbortSignal = new AbortController().signal;
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(Response.json({ searchId: "s1", total: 21, articles: [hit], nextCursor: "next" }))
    .mockResolvedValueOnce(Response.json({ searchId: "s1", total: 21, articles: [{ ...hit, id: "KB-2" }], nextCursor: null }))
    .mockResolvedValueOnce(Response.json({ id: "KB-2", content: "Full instructions" })));

  const first: ArticlePage = await service.searchArticles("refund", { ...defaultOptions, from: "2026-01-01" }, signal);
  expect(first).toMatchObject({ total: 21, articles: [{ id: "KB-1" }] });
  expect(fetch).toHaveBeenCalledTimes(1);
  const second: ArticlePage = await service.searchArticles("refund", defaultOptions, signal, 2);
  expect(fetch).toHaveBeenCalledTimes(2);
  const keys: Set<string> = new Set();
  const bodies: unknown[] = [];
  for (const [url, init] of vi.mocked(fetch).mock.calls) {
    expect(url).toBe("/api/v1/search");
    expect(init).toMatchObject({ method: "POST", signal });
    const headers: Headers = new Headers(init?.headers);
    expect(headers.get("Content-Type")).toBe("application/json");
    const key: string = headers.get("Idempotency-Key") ?? "";
    expect(key).toBeTruthy();
    keys.add(key);
    bodies.push(JSON.parse(String(init?.body)));
  }
  expect(keys.size).toBe(2);
  expect(bodies).toEqual([
    { query: "refund", options: { tags: [], sort: "relevance" }, page: 1, pageSize: 20 },
    { query: "refund", options: { tags: [], sort: "relevance" }, page: 2, pageSize: 20 },
  ]);
  const selected: ArticleResult = second.articles[0];
  if (!("loadContent" in selected)) throw new Error("Expected a preview");
  await expect(selected.loadContent(signal)).resolves.toBe("Full instructions");
  expect(fetch).toHaveBeenLastCalledWith("/api/v1/articles/KB-2?searchId=s1", expect.objectContaining({ signal }));
});

it("sends complete filters and encodes suggestion queries", async (): Promise<void> => {
  const service: IArticleService = backend();
  const signal: AbortSignal = new AbortController().signal;
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(Response.json(["Orders"]))
    .mockResolvedValueOnce(Response.json({ searchId: "s2", total: 0, articles: [], nextCursor: null })));
  await expect(service.suggestArticles("A & B", signal)).resolves.toEqual(["Orders"]);
  expect(fetch).toHaveBeenCalledWith("/api/v1/suggestions?query=A+%26+B", expect.objectContaining({ signal }));
  const options: SearchOptions = {
    category: "Orders", tags: ["Returns"], sort: SortOrder.Date, from: "2025-01-01", to: "2026-01-31",
  };
  await service.searchArticles("", options, signal);
  expect(JSON.parse(String(vi.mocked(fetch).mock.calls[1][1]?.body))).toMatchObject({ query: "", options });
});

it("stops on cancellation, invalid results and oversized pages", async (): Promise<void> => {
  const service: IArticleService = backend();
  const controller: AbortController = new AbortController();
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(Response.json({ searchId: "s1", total: 21, articles: [{}], nextCursor: null }))
    .mockImplementation(async (): Promise<Response> => Response.json({ searchId: "s1", total: 21, articles: Array(21).fill(hit), nextCursor: null })));
  const search: () => Promise<ArticlePage> = (): Promise<ArticlePage> =>
    service.searchArticles("refund", defaultOptions, controller.signal);
  await expect(search()).rejects.toThrow("Invalid search");
  await expect(search()).rejects.toThrow("Invalid search");
  controller.abort();
  await expect(search()).rejects.toMatchObject({ name: "AbortError" });
  expect(fetch).toHaveBeenCalledTimes(2);
});
