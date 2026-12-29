/* Exercises the HTTP contract with real Request objects and an isolated temporary database. */

import { existsSync, mkdtempSync, rmdirSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { afterAll, expect, it, vi } from "vite-plus/test";
import handler from "../api/knowledge";
import library from "../public/api/articles.json" with { type: "json" };
import terms from "../public/api/article-terms.json" with { type: "json" };
import { matchingArticles, type ArticleTerms } from "../src/services/articleRanking";
import type { Article } from "../src/services/interfaces/articleService";
import { minute } from "./demoStore";
import { schema } from "./http";

vi.mock("node:os", async (original: () => Promise<typeof import("node:os")>): Promise<typeof import("node:os")> => {
  const os: typeof import("node:os") = await original();
  const folder: string = mkdtempSync(join(os.tmpdir(), "kb-demo-test-"));
  afterAll((): void => {
    const file: string = join(folder, "knowledge-search-demo-v1.sqlite");
    if (existsSync(file)) unlinkSync(file);
    rmdirSync(folder);
  });
  return { ...os, tmpdir: (): string => folder };
});

type SearchPage = {
  searchId: string;
  nextCursor: string | null;
  total: number;
  articles: { id: string; version: number; title: string }[];
  availableTags: string[];
};
type HeadersMap = Record<string, string>;
const validatePage: (data: unknown) => SearchPage = schema("SearchResults");
const draft: object = { title: "Demo title", category: "Returns", tags: ["Refunds"], content: "Demo body" };

class Client {
  private cookie: string = "";

  async send(path: string, method: string = "GET", data?: unknown, headers: HeadersMap = {}): Promise<Response> {
    const request: Request = new Request("http://localhost/api/v1/" + path, {
      method, headers: { Cookie: this.cookie, "Content-Type": "application/json", ...headers },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
    const response: Response = await handler.fetch(request);
    this.cookie = response.headers.get("set-cookie")?.split(";")[0] ?? this.cookie;
    expect(response.headers.get("cache-control")).toBe("no-store");
    if (!response.ok) {
      expect(response.headers.get("content-type")).toContain("application/problem+json");
      expect(await response.clone().json()).toMatchObject({
        status: response.status, requestId: response.headers.get("x-request-id"),
      });
    }
    return response;
  }

  async submit(data: unknown, key: string = crypto.randomUUID()): Promise<SearchPage> {
    const response: Response = await this.send("search", "POST", data, { "Idempotency-Key": key });
    expect(response.status).toBe(200);
    return validatePage(await response.json());
  }
}

it("limits result tags and keeps external URLs out of search and detail responses", async (): Promise<void> => {
  const client: Client = new Client();
  const browse: SearchPage = await client.submit({ query: "" });
  const maxAvailableTags: number = 100;
  expect(browse.availableTags).toHaveLength(maxAvailableTags);
  expect(browse.availableTags).toEqual([...browse.availableTags].sort());

  const page: SearchPage = await client.submit({ query: "Beagle", options: { category: "Dog breeds" } });
  const beagle: SearchPage["articles"][number] | undefined = page.articles.find(
    ({ title }: SearchPage["articles"][number]): boolean => title === "Beagle breed guide",
  );
  expect(beagle).toMatchObject({ hasFullTextIndex: true });
  expect(beagle).not.toHaveProperty("sourceUrl");
  const detail: Response = await client.send("articles/" + beagle!.id + "?searchId=" + page.searchId);
  expect(detail.status).toBe(200);
  expect(await detail.json()).not.toHaveProperty("sourceUrl");
});

it("checks every indexed article and can match words beyond its stored guide", (): void => {
  const index: ArticleTerms = terms;
  const indexed: Article[] = library.filter((article: Article): boolean => Boolean(article.hasFullTextIndex));
  expect(Object.keys(index).sort()).toEqual(indexed.map(({ id }: Article): string => id).sort());

  const missing: string[] = [];
  for (const article of indexed) {
    const stored: string = [article.title, article.category, ...article.tags, article.content].join(" ").toLowerCase();
    const word: string | undefined = index[article.id].split(" ").find((term: string): boolean => !stored.includes(term));
    if (!word || !matchingArticles([article], word, index)[0]?.matchedInSource) missing.push(article.id);
  }
  expect(missing).toEqual([]);
});

it("finds a term from Beagle history that is absent from the stored guide", async (): Promise<void> => {
  const client: Client = new Client();
  const query: string = "Beagle horseback";
  const page: SearchPage = await client.submit({ query, options: { category: "Dog breeds" } });
  const hit: SearchPage["articles"][number] = page.articles[0];
  expect(hit).toMatchObject({ title: "Beagle breed guide", matchedInSource: true });
  const detail: Response = await client.send("articles/" + hit.id);
  expect(detail.status).toBe(200);
  expect((await detail.text()).toLowerCase()).not.toContain("horseback");
  const params: URLSearchParams = new URLSearchParams({ query });
  expect(await (await client.send("suggestions?" + params)).json()).toContain(hit.title);
});

it("filters full-text matches by the pet care tag", async (): Promise<void> => {
  const client: Client = new Client();
  const page: SearchPage = await client.submit({ query: "Beagle begueule", options: { tags: ["Pet care library"] } });
  expect(page.articles).toMatchObject([{
    title: "Beagle breed profile", hasFullTextIndex: true, matchedInSource: true,
  }]);
});

it("searches indexed shopping answers within the FAQ category", async (): Promise<void> => {
  const client: Client = new Client();
  const page: SearchPage = await client.submit({ query: "orthopedic beds washable", options: { category: "Product FAQs" } });
  expect(page.articles).toContainEqual(expect.objectContaining({
    title: "What is the best way to clean orthopedic dog beds?",
    matchedInSource: true,
  }));
});

it("serves the configured page and limits suggestions", async (): Promise<void> => {
  const client: Client = new Client();
  expect(await (await client.send("pages/knowledge-search")).json()).toMatchObject({ id: "knowledge-search" });
  expect((await client.send("pages/missing")).status).toBe(404);
  expect(await (await client.send("suggestions?query=refund&limit=1")).json()).toEqual(["Donate or discard refunded items"]);
  expect((await client.send("suggestions?query=x")).status).toBe(422);
  expect((await client.send("suggestions?query=refund&agentId=foreign")).status).toBe(422);
  expect((await client.send("search")).status).toBe(405);
});

it("rejects malformed, oversized and non-JSON requests with problem details", async (): Promise<void> => {
  const client: Client = new Client();
  const headers: HeadersMap = { "Idempotency-Key": crypto.randomUUID() };
  const malformed: Request = new Request("http://localhost/api/v1/search", {
    method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: "{",
  });
  expect((await handler.fetch(malformed)).status).toBe(400);
  expect((await client.send("search", "POST", {}, { ...headers, "Content-Type": "text/plain" })).status).toBe(415);
  expect((await client.send("search", "POST", { query: "x".repeat(16 * 1024) }, headers)).status).toBe(413);
  const reversed: Response = await client.send("search", "POST", {
    query: "", options: { from: "2026-11-02", to: "2026-11-01" },
  }, headers);
  expect(await reversed.json()).toMatchObject({ status: 422, code: "VALIDATION_ERROR", field: "/options/from" });
});

it("validates request bodies and applies optional inclusive bounds, filters and sort", async (): Promise<void> => {
  const client: Client = new Client();
  const headers: HeadersMap = { "Idempotency-Key": crypto.randomUUID() };
  expect((await client.send("search", "POST", { query: "" })).status).toBe(400);
  for (const input of [
    { query: "", options: { tags: ["Refunds", " refunds"] } },
    { query: "a", page: 0 }, { query: "a", page: 1.5 }, { query: "a", pageSize: 51 }, { query: "", cursor: "abc" }, { query: "", tenantId: "foreign" },
  ]) {
    expect((await client.send("search", "POST", input, headers)).status).toBe(422);
  }
  const page: SearchPage = await client.submit({
    query: "", options: { category: "Returns", sort: "popularity", from: "2026-11-19" },
  });
  expect(page.articles[0].title).toBe("Start a return");
  expect(page.articles[0]).not.toHaveProperty("content");
  expect((await client.submit({ query: "", options: { to: "2000-01-01" } })).total).toBe(0);
  expect((await client.submit({ query: "", options: { tags: ["refunds", "returns"], category: "Returns" } })).total).toBe(1);
});

it("replays a search once, scopes cursors to the session and expires the snapshot", async (): Promise<void> => {
  vi.useFakeTimers();
  const client: Client = new Client();
  const key: string = crypto.randomUUID();
  const first: SearchPage = await client.submit({ query: "refund", pageSize: 1 }, key);
  expect(first.total).toBeGreaterThan(first.articles.length);
  expect(await client.submit({ pageSize: 1, query: "refund" }, key)).toEqual(first);
  expect((await client.send("search", "POST", { query: "other" }, { "Idempotency-Key": key })).status).toBe(409);
  const next: object = { cursor: first.nextCursor };
  const second: SearchPage = await client.submit(next);
  const direct: SearchPage = await client.submit({ query: "refund", page: 2, pageSize: 1 });
  expect(direct.articles).toEqual(second.articles);
  expect(direct.total).toBe(first.total);
  const context: string = "?searchId=" + direct.searchId;
  expect((await client.send("articles/" + first.articles[0].id + context)).status).toBe(404);
  expect((await client.send("articles/" + direct.articles[0].id + context)).status).toBe(200);
  expect(second.searchId).toBe(first.searchId);
  expect(second.articles[0].id).not.toBe(first.articles[0].id);
  expect(second.availableTags).toEqual(first.availableTags);
  const headers: HeadersMap = { "Idempotency-Key": crypto.randomUUID() };
  expect((await new Client().send("search", "POST", next, headers)).status).toBe(404);
  vi.advanceTimersByTime(5 * minute);
  expect((await client.send("search", "POST", next, headers)).status).toBe(410);
});

it("keeps new drafts private and handles retried creation", async (): Promise<void> => {
  const client: Client = new Client();
  const headers: HeadersMap = { "Idempotency-Key": crypto.randomUUID() };
  const created: Response = await client.send("articles", "POST", draft, headers);
  expect(created.status).toBe(201);
  const location: string = created.headers.get("location")!.replace("/api/v1/", "");
  const copy: Response = await client.send("articles", "POST", draft, headers);
  expect(await copy.json()).toEqual(await created.json());
  expect((await client.send(location)).status).toBe(200);
  expect((await client.send(location.split("?")[0])).status).toBe(404);
  expect((await new Client().send(location)).status).toBe(404);
});

it("checks revision validators, preserves published content and retires only within the current session", async (): Promise<void> => {
  const client: Client = new Client();
  const first: SearchPage = await client.submit({ query: "refund", pageSize: 1 });
  const path: string = "articles/" + first.articles[0].id;
  const latest: Response = await client.send(path + "?view=latest");
  expect(await latest.json()).not.toHaveProperty("viewCount");
  const headers: HeadersMap = { "If-Match": latest.headers.get("etag")! };
  expect((await client.send(path, "PUT", draft)).status).toBe(428);
  const updated: Response = await client.send(path, "PUT", draft, headers);
  expect(await updated.json()).toMatchObject({ ...draft, status: "draft", version: 2 });
  expect(await (await client.send(path)).json()).toMatchObject({ status: "published", version: 1 });
  expect((await client.send(path, "DELETE", undefined, headers)).status).toBe(412);
  expect((await client.send(path, "DELETE", undefined, { "If-Match": updated.headers.get("etag")! })).status).toBe(204);
  expect((await client.send(path)).status).toBe(404);
  expect((await new Client().send(path)).status).toBe(200);
  expect((await client.submit({ query: "refund" })).total).toBe(first.total - 1);
  expect((await client.send("search", "POST", { cursor: first.nextCursor }, { "Idempotency-Key": crypto.randomUUID() })).status).toBe(410);
});

it("counts delivered actions once, rolls back invalid batches and excludes browse and paging", async (): Promise<void> => {
  const client: Client = new Client();
  const now: string = new Date().toISOString();
  const date: string = now.split("T")[0];
  const report: string = "analytics/summary?from=" + date + "&to=" + date;
  const page: SearchPage = await client.submit({ query: "refund", pageSize: 1 });
  const next: SearchPage = await client.submit({ cursor: page.nextCursor });
  const articleId: string = next.articles[0].id;
  const event: object = {
    eventId: crypto.randomUUID(), searchId: page.searchId, articleId, version: next.articles[0].version,
    type: "article_opened", occurredAt: now,
  };
  await client.submit({ query: "" });
  await client.submit({ query: "no-match-at-all" });
  const batch: object = { events: [event] };
  expect((await client.send("analytics/events", "POST", batch)).status).toBe(404);
  expect((await client.send("articles/" + articleId + "?searchId=" + page.searchId)).status).toBe(200);
  const invalid: object = { ...event, eventId: crypto.randomUUID(), version: 99 };
  expect((await client.send("analytics/events", "POST", { events: [event, invalid] })).status).toBe(404);
  expect(await (await client.send(report)).json()).toMatchObject({ searches: 2, zeroResultSearches: 1, articleOpens: 0 });
  expect((await client.send("analytics/events", "POST", batch)).status).toBe(202);
  expect((await client.send("analytics/events", "POST", batch)).status).toBe(202);
  expect(await (await client.send(report)).json()).toMatchObject({ articleOpens: 1, searchesWithOpen: 1 });
  expect((await client.send("analytics/summary?from=2026-01-01&to=2026-02-01")).status).toBe(422);
});
