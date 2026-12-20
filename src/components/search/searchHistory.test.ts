/* Checks migration, validation, option-only searches and the identity of saved searches. */

import { expect, it } from "vite-plus/test";
import { defaultOptions, SortOrder, type SearchOptions } from "../../services/interfaces/articleService";
import { readHistory, rememberSearch, type SearchRequest } from "./searchHistory";

it("loads text-only searches with defaults and skips malformed history", (): void => {
  const saved: string = JSON.stringify(["refund", { query: "bad", options: { tags: null } }, "shipping"]);
  expect(readHistory(saved)).toEqual([
    { query: "refund", options: defaultOptions },
    { query: "shipping", options: defaultOptions },
  ]);
  expect(readHistory("invalid JSON")).toEqual([]);
});

it("keeps searches with different options and ignores tag order and case when deduplicating", (): void => {
  const original: SearchRequest = { query: "refund", options: { ...defaultOptions, tags: ["Shipping", "Returns"] } };
  const variations: Partial<SearchOptions>[] = [
    { category: "Billing" }, { tags: ["Shipping"] }, { from: "2026-11-01" },
    { to: "2026-11-30" }, { sort: SortOrder.Date },
  ];
  for (const change of variations) {
    const other: SearchRequest = { query: original.query, options: { ...original.options, ...change } };
    expect(rememberSearch([original], other)).toEqual([other, original]);
  }
  const repeat: SearchRequest = { query: "REFUND", options: { ...defaultOptions, tags: ["returns", "shipping"] } };
  expect(rememberSearch([original], repeat)).toEqual([repeat]);
});

it("keeps a submitted filter-only search and ignores an empty default search", (): void => {
  const filtered: SearchRequest = { query: "", options: { ...defaultOptions, category: "Returns" } };
  const history: SearchRequest[] = rememberSearch([], filtered);
  expect(history).toEqual([filtered]);
  for (const options of [defaultOptions, { ...defaultOptions, sort: SortOrder.Date }, { ...defaultOptions, from: "2026-11-01" }]) {
    expect(rememberSearch(history, { query: "", options })).toEqual(history);
  }
});
