/* Tests term matching, ranking, combined filters, sort order, and suggestion limits. */

import { beforeEach, expect, it, vi } from "vite-plus/test";
import { mockJsonFetch } from "../../test/serviceMocks";
import { defaultOptions, SortOrder, type Article, type ArticlePage, type ArticleResult, type SearchOptions } from "../interfaces/articleService";
import { createServices } from "../serviceFactory";

const base: Article = {
  id: "title",
  title: "Refund guide",
  category: "Orders",
  tags: ["Payments", "Returns"],
  content: "Check the order.",
  createdDate: "2026-01-01",
  lastUpdated: "2026-02-01",
  relevanceScore: 80,
  viewCount: 10,
};

const indexed: Article = { ...base, hasFullTextIndex: true };

const articles: Article[] = [
  { ...base, id: "body", title: "Order guide", content: "Request a refund.", tags: ["Returns"], viewCount: 90 },
  { ...base, id: "tag", title: "Card guide", tags: [...base.tags, "Refund"], lastUpdated: "2026-03-01" },
  base,
];

beforeEach((): void => {
  vi.stubEnv("VITE_API_MODE", "local");
  vi.useFakeTimers();
  mockJsonFetch(articles);
});

function search(query: string, options: Partial<SearchOptions> = {}): Promise<ArticleResult[]> {
  const results: Promise<ArticlePage> = createServices().articleService.searchArticles(
    query, { ...defaultOptions, ...options }, new AbortController().signal,
  );
  vi.runAllTimers();
  return results.then((page: ArticlePage): ArticleResult[] => page.articles);
}

it("requires every term and ranks title matches above tags and body text", async (): Promise<void> => {
  const results: ArticleResult[] = await search("  ReFuNd  ");
  expect(results.map(({ id, relevanceScore }: ArticleResult): [string, number] => [id, relevanceScore]))
    .toEqual([["title", 95], ["tag", 70], ["body", 45]]);
  expect(await search("refund card")).toMatchObject([{ id: "tag" }]);
  expect(await search("refund missing")).toEqual([]);
});

it("loads the source index only for text, then shares it between suggestions and searches", async (): Promise<void> => {
  vi.mocked(fetch)
    .mockResolvedValueOnce(Response.json([indexed]))
    .mockResolvedValueOnce(Response.json({ [indexed.id]: "blunder horseback" }));
  const { articleService }: ReturnType<typeof createServices> = createServices();
  const signal: AbortSignal = new AbortController().signal;
  const browse: Promise<ArticlePage> = articleService.searchArticles("", defaultOptions, signal);
  vi.runAllTimers();
  expect((await browse).articles).toEqual([indexed]);
  expect(fetch).toHaveBeenCalledTimes(1);

  const suggestions: Promise<string[]> = articleService.suggestArticles("Horseback", signal);
  vi.runAllTimers();
  expect(await suggestions).toEqual([indexed.title]);
  expect(fetch).toHaveBeenLastCalledWith(import.meta.env.BASE_URL + "api/article-terms.json", expect.anything());

  const results: Promise<ArticlePage> = articleService.searchArticles("refund HORSEBACK", defaultOptions, signal);
  vi.runAllTimers();
  expect((await results).articles).toMatchObject([{ id: indexed.id, matchedInSource: true }]);
  const missing: Promise<ArticlePage> = articleService.searchArticles("horseback missing", defaultOptions, signal);
  vi.runAllTimers();
  expect((await missing).articles).toEqual([]);
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("shares an in-flight index across search and autocomplete even if autocomplete is cancelled", async (): Promise<void> => {
  const pending: PromiseWithResolvers<Response> = Promise.withResolvers<Response>();
  vi.mocked(fetch).mockResolvedValueOnce(Response.json([indexed])).mockReturnValueOnce(pending.promise);
  const { articleService }: ReturnType<typeof createServices> = createServices();
  const typing: AbortController = new AbortController();
  const suggestions: Promise<string[]> = articleService.suggestArticles("hor", typing.signal);
  const results: Promise<ArticlePage> = articleService.searchArticles("horseback", defaultOptions, new AbortController().signal);
  await vi.runAllTimersAsync();
  typing.abort();
  await expect(suggestions).rejects.toMatchObject({ name: "AbortError" });
  pending.resolve(Response.json({ [indexed.id]: "horseback" }));
  expect((await results).articles).toMatchObject([{ id: indexed.id }]);
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("retries an incomplete index instead of silently returning summary-only results", async (): Promise<void> => {
  vi.mocked(fetch)
    .mockResolvedValueOnce(Response.json([indexed]))
    .mockResolvedValueOnce(Response.json({}))
    .mockResolvedValueOnce(Response.json({ [indexed.id]: "horseback" }));
  const { articleService }: ReturnType<typeof createServices> = createServices();
  const signal: AbortSignal = new AbortController().signal;
  const first: Promise<ArticlePage> = articleService.searchArticles("horseback", defaultOptions, signal);
  vi.runAllTimers();
  await expect(first).rejects.toThrow("incomplete");
  const retry: Promise<ArticlePage> = articleService.searchArticles("horseback", defaultOptions, signal);
  vi.runAllTimers();
  expect((await retry).articles).toMatchObject([{ id: indexed.id }]);
  expect(fetch).toHaveBeenCalledTimes(3);
});

it("combines category, every selected tag and both inclusive date boundaries", async (): Promise<void> => {
  const filters: Partial<SearchOptions> = {
    category: "Orders", tags: ["returns", " PAYMENTS "], from: "2026-02-01", to: "2026-03-01",
  };
  expect(await search("", filters)).toMatchObject([{ id: "tag" }, { id: "title" }]);
  expect(await search("", { ...filters, category: "Other" })).toEqual([]);
  expect(await search("", { ...filters, from: "2026-02-02" })).toMatchObject([{ id: "tag" }]);
  expect(await search("", { ...filters, to: "2026-02-28" })).toMatchObject([{ id: "title" }]);
});

it("orders matches by newest update or most views regardless of relevance", async (): Promise<void> => {
  expect((await search("refund", { sort: SortOrder.Date }))[0].id).toBe("tag");
  expect((await search("refund", { sort: SortOrder.Popularity }))[0].id).toBe("body");
});

it("limits suggestions to the five highest-ranked matching titles", async (): Promise<void> => {
  const guides: Article[] = [10, 20, 30, 40, 50, 60].map((score: number): Article => ({
    ...base, id: String(score), title: `Guide ${score}`, relevanceScore: score,
  }));
  vi.mocked(fetch).mockResolvedValueOnce(Response.json([...guides, { ...base, title: "Unrelated" }]));
  const suggestions: Promise<string[]> = createServices().articleService.suggestArticles("guide", new AbortController().signal);
  vi.runAllTimers();
  expect(await suggestions).toEqual(["Guide 60", "Guide 50", "Guide 40", "Guide 30", "Guide 20"]);
});
