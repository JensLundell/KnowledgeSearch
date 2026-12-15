/* Shares pending category and tag requests and caches validated choices until expiry. */

import { createMockEndpoints, type MockEndpoints } from "./mockEndpoints";
import type { IListOfValuesService, SearchFilterValues } from "../interfaces/listOfValuesService";

type PendingRequest = {
  controller: AbortController;
  promise: Promise<SearchFilterValues>;
  callers: number;
};

const DEFAULT_CACHE_SECONDS: number = 300;
const MILLISECONDS_PER_SECOND: number = 1000;

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry: unknown): boolean => typeof entry === "string");
}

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
  let pending: PendingRequest | undefined;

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

  function startRequest(): PendingRequest {
    const controller: AbortController = new AbortController();
    const promise: Promise<SearchFilterValues> = fetchSearchValues(controller.signal).finally((): void => {
      if (pending?.controller === controller) pending = undefined;
    });
    return { controller, promise, callers: 0 };
  }

  async function getSearchValues(signal: AbortSignal): Promise<SearchFilterValues> {
    signal.throwIfAborted();
    if (cached && Date.now() < cached.expiresAt) return structuredClone(cached.values);

    pending ??= startRequest();
    const request: PendingRequest = pending;
    request.callers += 1;
    try {
      const values: SearchFilterValues = await new Promise<SearchFilterValues>((
        resolve: (values: SearchFilterValues) => void,
        reject: (reason: unknown) => void,
      ): void => {
        const abort: () => void = (): void => reject(signal.reason);
        signal.addEventListener("abort", abort, { once: true });
        request.promise.finally((): void => signal.removeEventListener("abort", abort)).then(resolve, reject);
      });
      return structuredClone(values);
    } finally {
      // A component can unmount while another still needs the same request.
      request.callers -= 1;
      if (request.callers === 0 && pending === request) {
        pending = undefined;
        request.controller.abort();
      }
    }
  }

  return { getSearchValues };
}
