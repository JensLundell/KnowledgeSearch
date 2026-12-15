/* Debounces suggestion requests, cancels outdated lookups, and handles query submission. */

import { useDebouncedValue, type UseDebouncedValueReturnValue } from "@mantine/hooks";
import { useEffect, useState, type Dispatch, type SetStateAction } from "react";

export type SearchBarProps = {
  value: string;
  onChange: (value: string) => void;
  onSearch: (query: string) => void;
  loadSuggestions: (query: string, signal: AbortSignal) => Promise<string[]>;
};

const SUGGESTION_DEBOUNCE_MS: number = 250;
const MIN_SUGGESTION_QUERY_LENGTH: number = 2;

type SearchSuggestions = { query: string; titles: string[] };

export type SearchBarViewModel = {
  suggestions: string[];
  submit: () => void;
};

export function useSearchBar({ value, onSearch, loadSuggestions }: SearchBarProps): SearchBarViewModel {
  const query: string = value.trim();
  const [debouncedQuery]: UseDebouncedValueReturnValue<string> = useDebouncedValue(query, SUGGESTION_DEBOUNCE_MS);
  const [suggestions, setSuggestions]: [SearchSuggestions, Dispatch<SetStateAction<SearchSuggestions>>] =
    useState<SearchSuggestions>({ query: "", titles: [] });

  useEffect((): (() => void) | undefined => {
    if (debouncedQuery.length < MIN_SUGGESTION_QUERY_LENGTH) return;

    const controller: AbortController = new AbortController();
    loadSuggestions(debouncedQuery, controller.signal)
      .then((titles: string[]): void => {
        if (!controller.signal.aborted) setSuggestions({ query: debouncedQuery, titles });
      })
      .catch((): void => {
        if (!controller.signal.aborted) setSuggestions({ query: debouncedQuery, titles: [] });
      });
    return (): void => controller.abort();
  }, [debouncedQuery, loadSuggestions]);

  return {
    suggestions: suggestions.query === query ? suggestions.titles : [],
    submit: (): void => onSearch(value),
  };
}
