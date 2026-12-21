/* Validates string lists and shared article fields returned by the mock data sources. */

import type { Article } from "../interfaces/articleService";

export function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry: unknown): boolean => typeof entry === "string");
}

function isArticleDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value));
}

export function hasArticleMetadata(value: unknown): value is Omit<Article, "content"> {
  if (typeof value !== "object" || value === null) return false;

  const article: Partial<Record<keyof Article, unknown>> = value;
  return typeof article.id === "string" &&
    typeof article.title === "string" &&
    typeof article.category === "string" &&
    isStringList(article.tags) &&
    typeof article.relevanceScore === "number" && Number.isFinite(article.relevanceScore) &&
    isArticleDate(article.createdDate) &&
    isArticleDate(article.lastUpdated) &&
    typeof article.viewCount === "number" && Number.isFinite(article.viewCount);
}

export function isArticle(value: unknown): value is Article {
  return hasArticleMetadata(value) && "content" in value && typeof value.content === "string";
}
