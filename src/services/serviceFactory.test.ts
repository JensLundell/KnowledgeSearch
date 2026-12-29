/* Checks mock routing and isolation of caches and simulated failures between service sets. */

import { expect, it, vi } from "vite-plus/test";
import { defaultOptions, type ArticlePage, type ArticleResult } from "./interfaces/articleService";
import type { IServices } from "./interfaces/services";
import { createServices } from "./serviceFactory";
import { mockJsonFetch } from "../test/serviceMocks";

type ServicePair = { first: IServices; second: IServices; signal: AbortSignal };

function createServicePair(): ServicePair {
  return { first: createServices(), second: createServices(), signal: new AbortController().signal };
}

function search(services: IServices, signal: AbortSignal): Promise<ArticleResult[]> {
  const result: Promise<ArticlePage> = services.articleService.searchArticles("", defaultOptions, signal);
  vi.runAllTimers();
  return result.then((page: ArticlePage): ArticleResult[] => page.articles);
}

it("shares lookups within a service set and isolates the cache between sets", async (): Promise<void> => {
  vi.stubEnv("VITE_LIST_OF_VALUES_CACHE_SECONDS", "60");
  const { first, second, signal }: ServicePair = createServicePair();
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(Response.json({ categories: ["First"], tags: [] }))
    .mockResolvedValueOnce(Response.json({ categories: ["Second"], tags: [] })));

  const readFirst: () => Promise<string[]> = async (): Promise<string[]> =>
    (await first.listOfValuesService.getSearchValues(signal)).categories;

  expect(await Promise.all([readFirst(), readFirst()])).toEqual([["First"], ["First"]]);
  expect(await readFirst()).toEqual(["First"]);
  expect((await second.listOfValuesService.getSearchValues(signal)).categories).toEqual(["Second"]);
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("keeps the simulated first-search failure local to each service set", async (): Promise<void> => {
  vi.useFakeTimers();
  vi.stubGlobal("location", { search: "?mockError=1" });
  mockJsonFetch([]);
  const { first, second, signal }: ServicePair = createServicePair();

  await expect(search(first, signal)).rejects.toThrow("temporarily unavailable");
  await expect(search(first, signal)).resolves.toEqual([]);
  await expect(search(second, signal)).rejects.toThrow("temporarily unavailable");
});

it("uses the selected article source for both search and suggestions", async (): Promise<void> => {
  vi.useFakeTimers();
  const baseUrl: string = "https://example.com/mock";
  vi.stubEnv("VITE_API_BASE_URL", baseUrl);
  mockJsonFetch([]);
  const signal: AbortSignal = new AbortController().signal;

  for (const mode of ["local", "remote-mock"]) {
    vi.stubEnv("VITE_API_MODE", mode);
    vi.mocked(fetch).mockClear();
    const services: IServices = createServices();
    const root: string = mode === "local" ? import.meta.env.BASE_URL : baseUrl + "/";
    const expectedUrl: string = root + "api/articles.json";
    await search(services, signal);
    expect(fetch).toHaveBeenLastCalledWith(expectedUrl, expect.anything());
    const suggestions: Promise<string[]> = services.articleService.suggestArticles("refund", signal);
    vi.runAllTimers();
    await suggestions;
    const expectedFetches: number = mode === "local" ? 1 : 2;
    expect(fetch).toHaveBeenCalledTimes(expectedFetches);
    expect(fetch).toHaveBeenLastCalledWith(expectedUrl, expect.anything());
  }
});

it("uses only recognized URL overrides and otherwise keeps the configured default", async (): Promise<void> => {
  const hosted: string = "https://example.com/mock/list-of-values";
  const local: string = "/api/list-of-values.json";
  const backend: string = "/api/v1/list-of-values";
  vi.stubEnv("VITE_API_BASE_URL", "https://example.com/mock/");
  mockJsonFetch({ categories: [], tags: [] });
  const cases: [string, string, string][] = [
    ["local", "?other=1&apiMode=backend", backend],
    ["backend", "?apiMode=local", local],
    ["local", "?apiMode=oracle", "/api/oracle/list-of-values"],
    ["oracle", "", "/api/oracle/list-of-values"],
    ["local", "?apiMode=postgres", "/api/postgres/list-of-values"],
    ["postgres", "", "/api/postgres/list-of-values"],
    ["local", "?apiMode=remote-mock", hosted],
    ["remote-mock", "?apiMode=https://example.org", hosted],
    ["backend", "", backend],
    ["", "", local],
  ];
  for (const [mode, search, expected] of cases) {
    vi.stubEnv("VITE_API_MODE", mode);
    vi.stubGlobal("location", { search });
    await createServices().listOfValuesService.getSearchValues(new AbortController().signal);
    expect(fetch).toHaveBeenLastCalledWith(expected, expect.anything());
  }
});

it("rejects unknown modes and missing hosted URLs", (): void => {
  vi.stubEnv("VITE_API_MODE", "unknown");
  expect((): IServices => createServices()).toThrow("VITE_API_MODE");
  vi.stubEnv("VITE_API_MODE", "remote-mock");
  vi.stubEnv("VITE_API_BASE_URL", " ");
  expect((): IServices => createServices()).toThrow("VITE_API_BASE_URL");
});
