/* Defines supported page sections, filter visibility, and the page configuration contract. */

export const DEFAULT_SEARCH_PAGE_ID: string = "knowledge-search";

export enum PageSection {
  Header = "header",
  Heading = "heading",
  SearchBar = "searchBar",
  SearchOptions = "searchOptions",
  RecentSearches = "recentSearches",
}

export const SEARCH_FILTERS: readonly ["category", "dateRange", "tags", "sort"] = ["category", "dateRange", "tags", "sort"];
type SearchFilter = (typeof SEARCH_FILTERS)[number];

export type SearchOptionsVisibility = Partial<Record<SearchFilter, boolean>>;

export type PageConfiguration = {
  id: string;
  title: string;
  description: string;
  sections: PageSection[];
  filters: SearchFilter[];
};

export interface IPageConfigurationService {
  loadPageConfiguration(pageId: string, signal: AbortSignal): Promise<PageConfiguration>;
}
