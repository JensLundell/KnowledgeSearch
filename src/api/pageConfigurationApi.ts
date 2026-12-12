export const DEFAULT_SEARCH_PAGE_ID: string = "knowledge-search";

export enum PageSection {
  Header = "header",
  Heading = "heading",
  SearchBar = "searchBar",
  SearchOptions = "searchOptions",
  RecentSearches = "recentSearches",
}

const CONFIGURATION_ENDPOINT: string = "api/pages";
const SEARCH_FILTERS: readonly ["category", "dateRange", "tags", "sort"] = ["category", "dateRange", "tags", "sort"];
type SearchFilter = (typeof SEARCH_FILTERS)[number];

export type SearchOptionsVisibility = Partial<Record<SearchFilter, boolean>>;

export type PageConfiguration = {
  id: string;
  title: string;
  description: string;
  sections: PageSection[];
  filters: SearchFilter[];
};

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

export async function loadPageConfiguration(pageId: string, signal: AbortSignal): Promise<PageConfiguration> {
  const url: string = `${import.meta.env.BASE_URL}${CONFIGURATION_ENDPOINT}/${encodeURIComponent(pageId)}.json`;
  const response: Response = await fetch(url, {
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
