/* Tests cache expiry, shared request cancellation, and retries after lookup failures. */

import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import type { IListOfValuesService, SearchFilterValues } from "../interfaces/listOfValuesService";
import { createListOfValuesService } from "./listOfValuesService";

const choices: SearchFilterValues = { categories: ["Billing"], tags: ["Refunds"] };
const cacheSetting: string = "VITE_LIST_OF_VALUES_CACHE_SECONDS";

beforeEach((): void => {
  vi.stubGlobal("fetch", vi.fn(async (): Promise<Response> => Response.json(choices)));
});

afterEach((): void => { vi.useRealTimers(); });

it("uses the configured lookup URL and defaults to local data when the mode is unset", async (): Promise<void> => {
  const endpointSetting: string = "VITE_API_BASE_URL";
  const baseUrl: string = "https://example.com/v1";
  const signal: AbortSignal = new AbortController().signal;

  vi.stubEnv("VITE_API_MODE", "remote-mock");
  vi.stubEnv(endpointSetting, ` ${baseUrl}/ `);
  await createListOfValuesService().getSearchValues(signal);
  expect(fetch).toHaveBeenLastCalledWith(`${baseUrl}/list-of-values`, expect.anything());

  vi.stubEnv("VITE_API_MODE", undefined);
  await createListOfValuesService().getSearchValues(signal);
  expect(fetch).toHaveBeenLastCalledWith(import.meta.env.BASE_URL + "api/list-of-values.json", expect.anything());
});

it("expires cached choices at the configured time and supports disabling caching", async (): Promise<void> => {
  vi.useFakeTimers();
  vi.stubEnv(cacheSetting, "1");
  const service: IListOfValuesService = createListOfValuesService();
  const signal: AbortSignal = new AbortController().signal;
  const oneSecondMs: number = 1000;
  const first: SearchFilterValues = await service.getSearchValues(signal);
  first.tags.pop();
  vi.advanceTimersByTime(oneSecondMs - 1);
  expect(await service.getSearchValues(signal)).toEqual(choices);
  expect(fetch).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(1);
  await service.getSearchValues(signal);
  expect(fetch).toHaveBeenCalledTimes(2);

  vi.stubEnv(cacheSetting, "0");
  const uncached: IListOfValuesService = createListOfValuesService();
  await uncached.getSearchValues(signal);
  await uncached.getSearchValues(signal);
  expect(fetch).toHaveBeenCalledTimes(4);
});

it("cancels a shared request only after the last caller leaves", async (): Promise<void> => {
  const service: IListOfValuesService = createListOfValuesService();
  const first: AbortController = new AbortController();
  const second: AbortController = new AbortController();
  const deferred: PromiseWithResolvers<Response> = Promise.withResolvers<Response>();
  vi.mocked(fetch).mockReturnValueOnce(deferred.promise);
  const a: Promise<SearchFilterValues> = service.getSearchValues(first.signal);
  const b: Promise<SearchFilterValues> = service.getSearchValues(second.signal);
  const shared: AbortSignal | null | undefined = vi.mocked(fetch).mock.calls[0][1]?.signal;
  first.abort();
  await expect(a).rejects.toMatchObject({ name: "AbortError" });
  expect(shared?.aborted).toBe(false);
  second.abort();
  await expect(b).rejects.toMatchObject({ name: "AbortError" });
  expect(shared?.aborted).toBe(true);
  deferred.resolve(Response.json(choices));
  expect(await service.getSearchValues(new AbortController().signal)).toEqual(choices);
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("allows a fresh lookup after an HTTP error or malformed response", async (): Promise<void> => {
  const service: IListOfValuesService = createListOfValuesService();
  const signal: AbortSignal = new AbortController().signal;
  vi.mocked(fetch)
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ categories: [], tags: [false] }));
  await expect(service.getSearchValues(signal)).rejects.toThrow("503");
  await expect(service.getSearchValues(signal)).rejects.toThrow("invalid");
  expect(await service.getSearchValues(signal)).toEqual(choices);
});
