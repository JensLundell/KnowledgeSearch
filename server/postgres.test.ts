/* Exercise the PostgreSQL gateway without downloading a model or needing a live Neon account. */

import { beforeEach, expect, it, vi, type Mock } from "vite-plus/test";
import handler from "../api/postgres";
import { embed } from "./embeddings";

const query: Mock = vi.fn();
vi.mock("@neondatabase/serverless", (): object => ({ neon: (): Mock => query }));
vi.mock("./embeddings", (): object => ({ embed: vi.fn() }));

function request(path: string, body?: object): Promise<Response> {
  return handler.fetch(new Request("http://localhost/api/postgres/" + path, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }));
}

beforeEach((): void => {
  vi.stubEnv("DATABASE_URL", "test-connection");
  query.mockReset().mockResolvedValue([{ articles: [], total: 0 }]);
  vi.mocked(embed).mockReset().mockResolvedValue([0, 1]);
});

it("binds the trimmed question, embedding and normalized filters separately from SQL", async (): Promise<void> => {
  const term: string = "where's my delivery";
  const response: Response = await request("search", {
    query: " " + term + " ", options: { tags: [" Refunds "], category: "Returns" },
  });
  expect(response.status).toBe(200);
  expect(embed).toHaveBeenCalledWith(term);
  const [sql, ...parameters]: [string[], ...unknown[]] = query.mock.calls[0] as [string[], ...unknown[]];
  expect(sql.join("")).not.toContain(term);
  expect(parameters).toEqual(expect.arrayContaining([term, "[0,1]", ["refunds"], "Returns"]));
  expect(await response.json()).toMatchObject({ total: 0, nextCursor: null });
});

it("skips embedding for suggestions, filters and article lookups", async (): Promise<void> => {
  query.mockResolvedValueOnce([{ title: "Lost package" }]);
  expect(await (await request("suggestions?query=lost")).json()).toEqual(["Lost package"]);
  expect((await request("search", { query: "", options: { category: "Delivery" } })).status).toBe(200);
  query.mockResolvedValueOnce([]);
  expect((await request("articles/KB-999")).status).toBe(404);
  expect(embed).not.toHaveBeenCalled();
});

it("rejects malformed input and missing credentials before starting a search", async (): Promise<void> => {
  expect((await request("search", { query: "refund", options: { tags: ["a", "A"] } })).status).toBe(422);
  vi.stubEnv("DATABASE_URL", "");
  expect((await request("search", { query: "refund" })).status).toBe(503);
  expect(embed).not.toHaveBeenCalled();
  expect(query).not.toHaveBeenCalled();
});

it("rejects unexpected database results before returning article data", async (): Promise<void> => {
  query.mockResolvedValueOnce([{ id: "KB-002", content: "Other article" }]);
  const response: Response = await request("articles/KB-001");
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain("Other article");
});

it("keeps database failures private", async (): Promise<void> => {
  query.mockRejectedValueOnce(new Error("private connection details"));
  const response: Response = await request("list-of-values");
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain("private connection details");
});
