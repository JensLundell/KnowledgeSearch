/* Fetches a page definition and validates its ID, sections, and filters. */

import { createMockEndpoints, type MockEndpoints } from "./mockEndpoints";
import {
  PageSection,
  SEARCH_FILTERS,
  type IPageConfigurationService,
  type PageConfiguration,
} from "../interfaces/pageConfigurationService";

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSupportedList<T extends string>(value: unknown, supported: readonly T[]): value is T[] {
  return Array.isArray(value) && value.every(
    (entry: unknown): boolean => supported.some((option: T): boolean => option === entry),
  );
}

function isPageConfiguration(value: unknown): value is PageConfiguration {
  return isObject(value) &&
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.description === "string" &&
    isSupportedList(value.sections, Object.values(PageSection)) &&
    isSupportedList(value.filters, SEARCH_FILTERS);
}

export function createPageConfigurationService(endpoints: MockEndpoints = createMockEndpoints()): IPageConfigurationService {
  async function loadPageConfiguration(pageId: string, signal: AbortSignal): Promise<PageConfiguration> {
    const response: Response = await fetch(endpoints.page(pageId), {
      headers: { Accept: "application/json" },
      signal,
    });

    if (!response.ok) {
      throw new Error(`Page configuration request failed (${response.status}).`);
    }

    const data: unknown = await response.json();
    if (!isPageConfiguration(data) || data.id !== pageId) {
      throw new Error("The page configuration response is invalid.");
    }
    return data;
  }

  return { loadPageConfiguration };
}
