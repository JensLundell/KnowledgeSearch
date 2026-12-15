/* Coordinates search requests, active filters, result state, article selection, and local history. */

import { useLocalStorage, type UseStorageReturnValue } from "@mantine/hooks";
import { useCallback, useEffect, useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { defaultOptions, type Article, type SearchOptions } from "../../services/interfaces/articleService";
import type { SearchOptionsVisibility } from "../../services/interfaces/pageConfigurationService";
import type { IServices } from "../../services/interfaces/services";
import { useServices } from "../../services/useServices";

type SearchRequest = { query: string; options: SearchOptions };
type SearchResponse = {
  request: SearchRequest;
  articles: Article[];
  error?: string;
};

const SEARCH_HISTORY_STORAGE_KEY: string = "knowledge-search-history";
const MAX_RECENT_SEARCHES: number = 5;

export type KnowledgeSearchOptions = {
  showSearchOptions?: boolean;
  searchOptions?: SearchOptionsVisibility;
};

export type KnowledgeSearchViewModel = {
  input: string;
  query: string;
  options: SearchOptions;
  visibleOptions?: Required<SearchOptionsVisibility>;
  valuesReloadKey: number;
  articles?: Article[];
  error?: string;
  article?: Article;
  history: string[];
  setInput: (value: string) => void;
  submitSearch: (value: string) => void;
  setOptions: (options: SearchOptions) => void;
  retrySearch: () => void;
  selectArticle: (article: Article | undefined) => void;
  loadSuggestions: (query: string, signal: AbortSignal) => Promise<string[]>;
};

export function useKnowledgeSearch({
  showSearchOptions = true, searchOptions,
}: KnowledgeSearchOptions = {}): KnowledgeSearchViewModel {
  const { articleService }: IServices = useServices();
  const loadSuggestions: (query: string, signal: AbortSignal) => Promise<string[]> = useCallback(
    (query: string, signal: AbortSignal): Promise<string[]> => articleService.suggestArticles(query, signal),
    [articleService],
  );
  const [input, setInput]: [string, Dispatch<SetStateAction<string>>] = useState("");
  const [request, setRequest]: [SearchRequest, Dispatch<SetStateAction<SearchRequest>>] =
    useState({ query: "", options: defaultOptions });
  const [response, setResponse]: [SearchResponse | undefined, Dispatch<SetStateAction<SearchResponse | undefined>>] =
    useState<SearchResponse>();
  const [valuesReloadKey, setValuesReloadKey]: [number, Dispatch<SetStateAction<number>>] = useState(0);
  const [article, setArticle]: [Article | undefined, Dispatch<SetStateAction<Article | undefined>>] =
    useState<Article>();
  const [history, setHistory]: UseStorageReturnValue<string[]> = useLocalStorage<string[]>({
    key: SEARCH_HISTORY_STORAGE_KEY,
    defaultValue: [],
    deserialize: (value: string | undefined): string[] => {
      try {
        if (value === undefined) return [];
        const saved: unknown = JSON.parse(value);
        return Array.isArray(saved) ? saved.filter((item: unknown): item is string => typeof item === "string").slice(0, MAX_RECENT_SEARCHES) : [];
      } catch {
        return [];
      }
    },
  });

  const showCategory: boolean = showSearchOptions && (searchOptions?.category ?? true);
  const showDateRange: boolean = showSearchOptions && (searchOptions?.dateRange ?? true);
  const showTags: boolean = showSearchOptions && (searchOptions?.tags ?? true);
  const showSort: boolean = showSearchOptions && (searchOptions?.sort ?? true);
  const activeRequest: SearchRequest = useMemo((): SearchRequest => ({
    query: request.query,
    options: {
      category: showCategory ? request.options.category : defaultOptions.category,
      from: showDateRange ? request.options.from : defaultOptions.from,
      to: showDateRange ? request.options.to : defaultOptions.to,
      tags: showTags ? request.options.tags : defaultOptions.tags,
      sort: showSort ? request.options.sort : defaultOptions.sort,
    },
  }), [request, showCategory, showDateRange, showTags, showSort]);
  const currentResponse: SearchResponse | undefined = response?.request === activeRequest ? response : undefined;

  useEffect((): (() => void) => {
    const controller: AbortController = new AbortController();
    articleService.searchArticles(activeRequest.query, activeRequest.options, controller.signal)
      .then((articles: Article[]): void => {
        if (!controller.signal.aborted) {
          setResponse({ request: activeRequest, articles });
        }
      })
      .catch((): void => {
        if (!controller.signal.aborted) {
          setResponse({
            request: activeRequest,
            articles: [],
            error: "The search could not be completed. Please try again.",
          });
        }
      });
    return (): void => controller.abort();
  }, [activeRequest, articleService]);

  function submitSearch(value: string): void {
    const query: string = value.trim();
    setInput(query);
    setRequest((previous: SearchRequest): SearchRequest => ({ ...previous, query }));
    if (query) {
      setHistory((previous: string[]): string[] => [
        query,
        ...previous.filter((item: string): boolean => item.toLowerCase() !== query.toLowerCase()),
      ].slice(0, MAX_RECENT_SEARCHES));
    }
  }

  function setOptions(options: SearchOptions): void {
    setRequest((previous: SearchRequest): SearchRequest => ({ ...previous, options }));
  }

  const retrySearch: () => void = useCallback((): void => {
    setRequest((previous: SearchRequest): SearchRequest => ({ ...previous }));
    setValuesReloadKey((previous: number): number => previous + 1);
  }, []);

  const visibleOptions: Required<SearchOptionsVisibility> = {
    category: showCategory, dateRange: showDateRange, tags: showTags, sort: showSort,
  };

  return {
    input,
    query: request.query,
    options: activeRequest.options,
    visibleOptions: Object.values(visibleOptions).some(Boolean) ? visibleOptions : undefined,
    valuesReloadKey,
    articles: currentResponse?.articles,
    error: currentResponse?.error,
    article,
    history,
    setInput,
    submitSearch,
    setOptions,
    retrySearch,
    selectArticle: setArticle,
    loadSuggestions,
  };
}
