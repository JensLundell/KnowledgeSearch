/* Validate external data before exposing typed article results and discard private fields. */

import { schema } from "../http.js";
import type { ArticleDetail, SearchFilterValues, SearchHit } from "./interfaces/articleRepository.js";

const parseHit: (data: unknown) => SearchHit = schema("SearchHit");
const parseValues: (data: unknown) => SearchFilterValues = schema("SearchFilterValues");
const parseSuggestions: (data: unknown) => string[] = schema("Suggestions");

// A schema mismatch from a data source is a service failure, not a caller's validation error.
function validated<T>(parse: (value: unknown) => T, data: unknown): T {
  try {
    return parse(data);
  } catch {
    throw new Error("Invalid article repository response.");
  }
}

export function searchHits(data: unknown): SearchHit[] {
  if (!Array.isArray(data)) throw new Error("Expected a list of search results.");
  return data.map((item: unknown): SearchHit => {
    const { id, title, version, category, tags, createdDate, lastUpdated, viewCount, relevanceScore, preview }: SearchHit =
      validated(parseHit, item);
    return { id, title, version, category, tags, createdDate, lastUpdated, viewCount, relevanceScore, preview };
  });
}

export function articleDetail(id: string, data: unknown): ArticleDetail | null {
  if (data === undefined) return null;
  if (!data || typeof data !== "object" || !("id" in data) || data.id !== id ||
      !("content" in data) || typeof data.content !== "string") throw new Error("Invalid article detail.");
  return { id, content: data.content };
}

export function suggestions(data: unknown): string[] {
  return validated(parseSuggestions, data);
}

export function searchValues(data: unknown): SearchFilterValues {
  const { categories, tags }: SearchFilterValues = validated(parseValues, data);
  return { categories, tags };
}
