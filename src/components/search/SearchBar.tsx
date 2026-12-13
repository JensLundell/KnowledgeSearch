import { Autocomplete, Button, type OptionsFilter } from "@mantine/core";
import { useDebouncedValue, type UseDebouncedValueReturnValue } from "@mantine/hooks";
import { useEffect, useState } from "react";
import type { Dispatch, JSX, SetStateAction, SubmitEvent } from "react";
import { Icon } from "../shared/Icons";

type SearchBarProps = {
  value: string;
  onChange: (value: string) => void;
  onSearch: (query: string) => void;
  loadSuggestions: (query: string, signal: AbortSignal) => Promise<string[]>;
};

const SUGGESTION_DEBOUNCE_MS: number = 250;
const MIN_SUGGESTION_QUERY_LENGTH: number = 2;

type SearchSuggestions = { query: string; titles: string[] };

export function SearchBar({ value, onChange, onSearch, loadSuggestions }: SearchBarProps): JSX.Element {
  const query: string = value.trim();
  const [debouncedQuery]: UseDebouncedValueReturnValue<string> = useDebouncedValue(query, SUGGESTION_DEBOUNCE_MS);
  const [suggestions, setSuggestions]: [SearchSuggestions, Dispatch<SetStateAction<SearchSuggestions>>] =
    useState<SearchSuggestions>({ query: "", titles: [] });

  useEffect((): (() => void) | undefined => {
    if (debouncedQuery.length < MIN_SUGGESTION_QUERY_LENGTH) return;

    const controller: AbortController = new AbortController();
    loadSuggestions(debouncedQuery, controller.signal)
      .then((titles: string[]): void => setSuggestions({ query: debouncedQuery, titles }))
      .catch((): void => {
        if (!controller.signal.aborted) setSuggestions({ query: debouncedQuery, titles: [] });
      });
    return (): void => controller.abort();
  }, [debouncedQuery, loadSuggestions]);

  return (
    <form className="search-form" role="search" onSubmit={(event: SubmitEvent<HTMLFormElement>): void => {
      event.preventDefault();
      onSearch(value);
    }}>
      <Autocomplete
        aria-label="Search articles"
        placeholder="Search articles or topics"
        leftSection={<Icon name="search" />}
        size="md"
        value={value}
        onChange={onChange}
        data={suggestions.query === query ? suggestions.titles : []}
        filter={({ options }: Parameters<OptionsFilter>[0]): ReturnType<OptionsFilter> => options}
        onOptionSubmit={onSearch}
        clearable
        clearButtonProps={{ "aria-label": "Clear search text" }}
      />
      <Button type="submit" size="md" color="blue.9" className="search-button">Search</Button>
    </form>
  );
}
