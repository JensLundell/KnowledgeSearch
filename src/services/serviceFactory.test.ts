/* Checks mock routing and isolation of caches and simulated failures between service sets. */

import { afterEach, expect, it, vi } from "vite-plus/test";
import { defaultOptions, type Article } from "./interfaces/articleService";
import type { IServices } from "./interfaces/services";
import { createServices } from "./serviceFactory";

afterEach((): void => {
  vi.useRealTimers();
});

it("shares lookups within a service set and isolates the cache between sets", async (): Promise<void> => {
  vi.stubEnv("VITE_LIST_OF_VALUES_CACHE_SECONDS", "60");
  const first: IServices = createServices();
  const second: IServices = createServices();
  const signal: AbortSignal = new AbortController().signal;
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
  vi.stubGlobal("fetch", vi.fn(async (): Promise<Response> => Response.json([])));
  const first: IServices = createServices();
  const second: IServices = createServices();
  const signal: AbortSignal = new AbortController().signal;

  function search(services: IServices): Promise<Article[]> {
    const result: Promise<Article[]> = services.articleService.searchArticles("", defaultOptions, signal);
    vi.runAllTimers();
    return result;
  }

  await expect(search(first)).rejects.toThrow("temporarily unavailable");
  await expect(search(first)).resolves.toEqual([]);
  await expect(search(second)).rejects.toThrow("temporarily unavailable");
});

it("uses the selected article source for both search and suggestions", async (): Promise<void> => {
  vi.useFakeTimers();
  const baseUrl: string = "https://example.com/mock";
  vi.stubEnv("VITE_API_BASE_URL", baseUrl);
  vi.stubGlobal("fetch", vi.fn(async (): Promise<Response> => Response.json([])));
  const signal: AbortSignal = new AbortController().signal;

  for (const mode of ["local", "remote-mock"]) {
    vi.stubEnv("VITE_API_MODE", mode);
    const services: IServices = createServices();
    const root: string = mode === "local" ? import.meta.env.BASE_URL : baseUrl + "/";
    const expectedUrl: string = root + "api/articles.json";
    const results: Promise<Article[]> = services.articleService.searchArticles("", defaultOptions, signal);
    vi.runAllTimers();
    await results;
    expect(fetch).toHaveBeenLastCalledWith(expectedUrl, expect.anything());
    const suggestions: Promise<string[]> = services.articleService.suggestArticles("refund", signal);
    vi.runAllTimers();
    await suggestions;
    expect(fetch).toHaveBeenLastCalledWith(expectedUrl, expect.anything());
  }
  expect(fetch).toHaveBeenCalledTimes(4);
});

it("rejects unknown modes and missing hosted URLs", (): void => {
  vi.stubEnv("VITE_API_MODE", "unknown");
  expect((): IServices => createServices()).toThrow("VITE_API_MODE");
  vi.stubEnv("VITE_API_MODE", "remote-mock");
  vi.stubEnv("VITE_API_BASE_URL", " ");
  expect((): IServices => createServices()).toThrow("VITE_API_BASE_URL");
});
