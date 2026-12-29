/* Shares pending category and tag requests and caches validated choices until expiry. */

import { shareRequest } from "./sharedRequest";
import { isStringList } from "./responseValidation";
import { createMockEndpoints, type MockEndpoints } from "./mockEndpoints";
import type { IListOfValuesService, SearchFilterValues } from "../interfaces/listOfValuesService";

const DEFAULT_CACHE_SECONDS: number = 300;
const MILLISECONDS_PER_SECOND: number = 1000;

function isSearchFilterValues(value: unknown): value is SearchFilterValues {
  return typeof value === "object" && value !== null &&
    "categories" in value && isStringList(value.categories) &&
    "tags" in value && isStringList(value.tags);
}

export function createListOfValuesService(endpoints: MockEndpoints = createMockEndpoints()): IListOfValuesService {
  const configuredSeconds: number = Number(import.meta.env.VITE_LIST_OF_VALUES_CACHE_SECONDS?.trim() || DEFAULT_CACHE_SECONDS);
  const cacheDurationMs: number = MILLISECONDS_PER_SECOND * (
    Number.isFinite(configuredSeconds) && configuredSeconds >= 0 ? configuredSeconds : DEFAULT_CACHE_SECONDS
  );
  let cached: { values: SearchFilterValues; expiresAt: number } | undefined;
  const load: (signal: AbortSignal) => Promise<SearchFilterValues> = shareRequest(fetchSearchValues);

  async function fetchSearchValues(signal: AbortSignal): Promise<SearchFilterValues> {
    const response: Response = await fetch(endpoints.filterValues, {
      headers: { Accept: "application/json" },
      signal,
    });

    if (!response.ok) {
      throw new Error(`List of values request failed (${response.status}).`);
    }

    const data: unknown = await response.json();
    signal.throwIfAborted();
    if (!isSearchFilterValues(data)) {
      throw new Error("The list of values response is invalid.");
    }
    if (cacheDurationMs > 0) {
      cached = { values: data, expiresAt: Date.now() + cacheDurationMs };
    }
    return data;
  }

  async function getSearchValues(signal: AbortSignal): Promise<SearchFilterValues> {
    signal.throwIfAborted();
    if (cached && Date.now() < cached.expiresAt) return structuredClone(cached.values);
    return structuredClone(await load(signal));
  }

  return { getSearchValues };
}
