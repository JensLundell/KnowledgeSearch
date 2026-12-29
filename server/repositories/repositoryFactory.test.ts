/* Verify gateway behavior with isolated, typed repository overrides and no database credentials. */

import { expect, it, vi, type Mock } from "vite-plus/test";
import { createSearchGateway } from "../searchGateway";
import type { ArticleDetail, IArticleRepository, SearchHit, SearchPage } from "./interfaces/articleRepository";
import { createArticleRepository } from "./repositoryFactory";

const prefix: string = "/api/test/";
const root: string = "http://localhost" + prefix;

it("passes page boundaries and sort to the repository and preserves its total", async (): Promise<void> => {
  const first: SearchHit = {
    id: "KB-001", version: 1, title: "Shipping", category: "Delivery", tags: ["Tracking"],
    createdDate: "2026-01-01", lastUpdated: "2026-01-02", viewCount: 3, relevanceScore: 90, preview: "Shipping times",
  };
  const second: SearchHit = { ...first, id: "KB-002", title: "Tracking", viewCount: 10, relevanceScore: 70 };
  const hits: SearchHit[] = [first, second];
  const searchArticles: Mock<IArticleRepository["searchArticles"]> =
    vi.fn<IArticleRepository["searchArticles"]>().mockResolvedValue({ articles: hits, total: 42 });
  const repository: IArticleRepository = createArticleRepository("mock", { searchArticles });
  const gateway: ReturnType<typeof createSearchGateway> = createSearchGateway(prefix, repository);
  const request: Request = new Request(root + "search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      query: "  package  ", options: { category: "Delivery", tags: [" Tracking "], sort: "popularity" }, page: 3, pageSize: 20,
    }),
  });
  const response: Response = await gateway.fetch(request);
  expect(searchArticles).toHaveBeenCalledWith("package", { category: "Delivery", tags: ["tracking"], sort: "popularity", limit: 20, offset: 40 }, request.signal);
  expect(await response.json()).toMatchObject({ articles: hits, total: 42, nextCursor: null });
  expect(hits).toEqual([first, second]);
});

it("keeps overrides local to each repository and maps missing articles to HTTP 404", async (): Promise<void> => {
  const repository: IArticleRepository = createArticleRepository("mock", {
    getArticle: async (id: string): Promise<ArticleDetail> => ({ id, content: "Test article" }),
  });
  const gateway: ReturnType<typeof createSearchGateway> = createSearchGateway(prefix, repository);
  const empty: ReturnType<typeof createSearchGateway> = createSearchGateway(prefix, createArticleRepository("mock"));
  const article: Request = new Request(root + "articles/KB-001");
  expect(await (await gateway.fetch(article)).json()).toEqual({ id: "KB-001", content: "Test article" });
  expect((await empty.fetch(article)).status).toBe(404);
  expect(await (await gateway.fetch(new Request(root + "list-of-values"))).json()).toEqual({ categories: [], tags: [] });
  expect(await (await gateway.fetch(new Request(root + "suggestions?query=demo"))).json()).toEqual([]);
});

it("keeps failures from an injected repository private", async (): Promise<void> => {
  const repository: IArticleRepository = createArticleRepository("mock", {
    searchArticles: async (): Promise<SearchPage> => { throw new Error("internal database details"); },
  });
  const gateway: ReturnType<typeof createSearchGateway> = createSearchGateway(prefix, repository);
  const response: Response = await gateway.fetch(new Request(root + "search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: "delivery" }),
  }));
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain("internal database details");
});
