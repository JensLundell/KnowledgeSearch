/* Shares sort labels and default-option checks between search filters and history. */

import { defaultOptions, SortOrder, type SearchOptions } from "../../services/interfaces/articleService";

export const sortLabels: Record<SortOrder, string> = {
  [SortOrder.Relevance]: "Relevance",
  [SortOrder.Date]: "Newest first",
  [SortOrder.Popularity]: "Most viewed",
};

// Sorting alone does not narrow the results, and the date filter needs both endpoints.
export function hasSearchCriteria(query: string, options: SearchOptions): boolean {
  return Boolean(query.trim() || options.category || options.tags.length || (options.from && options.to));
}

export function hasSearchOptions(options: SearchOptions): boolean {
  return Boolean(options.category || options.tags.length || options.from || options.to || options.sort !== defaultOptions.sort);
}
