/* Validates saved searches, migrates text-only history and keeps the five latest distinct requests. */

import { defaultOptions, SortOrder, type SearchOptions } from "../../services/interfaces/articleService";
import { hasSearchOptions } from "./searchOptions";

export type SearchRequest = { query: string; options: SearchOptions };

const MAX_RECENT_SEARCHES: number = 5;

export function searchKey({ query, options }: SearchRequest): string {
  // Tag matching ignores order and case. Sort a copy to keep the user's display order.
  const tags: string[] = options.tags.map((tag: string): string => tag.trim().toLowerCase()).sort();
  return JSON.stringify([query.toLowerCase(), options.category, options.from, options.to, tags, options.sort]);
}

export function rememberSearch(history: SearchRequest[], entry: SearchRequest): SearchRequest[] {
  if (!entry.query && !hasSearchOptions(entry.options)) return history;
  const key: string = searchKey(entry);
  return [entry, ...history.filter((item: SearchRequest): boolean => searchKey(item) !== key)]
    .slice(0, MAX_RECENT_SEARCHES);
}

function isSearchRequest(value: unknown): value is SearchRequest {
  if (!value || typeof value !== "object") return false;
  const { query, options }: Partial<SearchRequest> = value;
  return typeof query === "string" && !!options &&
    typeof options.category === "string" && typeof options.from === "string" && typeof options.to === "string" &&
    Array.isArray(options.tags) && options.tags.every((tag: unknown): boolean => typeof tag === "string") &&
    Object.values(SortOrder).includes(options.sort);
}

export function readHistory(value: string | undefined): SearchRequest[] {
  if (!value) return [];
  try {
    const saved: unknown = JSON.parse(value);
    if (!Array.isArray(saved)) return [];
    let history: SearchRequest[] = [];
    // Replay oldest first so that duplicates keep their most recent spelling and position.
    for (const item of saved.reverse()) {
      if (typeof item === "string") {
        history = rememberSearch(history, { query: item.trim(), options: defaultOptions });
      } else if (isSearchRequest(item)) {
        history = rememberSearch(history, item);
      }
    }
    return history;
  } catch {
    return [];
  }
}
