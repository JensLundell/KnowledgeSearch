/* Coordinates search requests, active filters, result state, article selection, and local history. */

import { useLocalStorage, type UseStorageReturnValue } from "@mantine/hooks";
import { useCallback, useEffect, useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { FIRST_PAGE, type ArticlePage, defaultOptions, type ArticleResult, type SearchOptions } from "../../services/interfaces/articleService";
import type { SearchOptionsVisibility } from "../../services/interfaces/pageConfigurationService";
import type { IServices } from "../../services/interfaces/services";
import { useServices } from "../../services/useServices";
import { readHistory, rememberSearch, type SearchRequest } from "./searchHistory";
import { hasSearchCriteria } from "./searchOptions";

type PageRequest = SearchRequest & { page?: number };
type SearchResponse = ArticlePage & {
  request: PageRequest;
  error?: string;
};

const SEARCH_HISTORY_STORAGE_KEY: string = "knowledge-search-history";

export type KnowledgeSearchOptions = {
  showSearchOptions?: boolean;
  searchOptions?: SearchOptionsVisibility;
};

export type KnowledgeSearchViewModel = {
  input: string;
  hasCriteria: boolean;
  query: string;
  options: SearchOptions;
  visibleOptions?: Required<SearchOptionsVisibility>;
  valuesReloadKey: number;
  articles?: ArticleResult[];
  total: number;
  page: number;
  changePage: (page: number) => void;
  error?: string;
  article?: ArticleResult;
  history: SearchRequest[];
  rerunSearch: (entry: SearchRequest) => void;
  setInput: (value: string) => void;
  submitSearch: (value: string) => void;
  setOptions: (options: SearchOptions) => void;
  retrySearch: () => void;
  selectArticle: (article: ArticleResult | undefined) => void;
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
  const [request, setRequest]: [PageRequest, Dispatch<SetStateAction<PageRequest>>] =
    useState({ query: "", options: defaultOptions });
  const [response, setResponse]: [SearchResponse | undefined, Dispatch<SetStateAction<SearchResponse | undefined>>] =
    useState<SearchResponse>();
  const [valuesReloadKey, setValuesReloadKey]: [number, Dispatch<SetStateAction<number>>] = useState(0);
  const [article, setArticle]: [ArticleResult | undefined, Dispatch<SetStateAction<ArticleResult | undefined>>] =
    useState<ArticleResult>();
  const [history, setHistory]: UseStorageReturnValue<SearchRequest[]> = useLocalStorage<SearchRequest[]>({
    key: SEARCH_HISTORY_STORAGE_KEY,
    defaultValue: [],
    deserialize: readHistory,
  });

  const showCategory: boolean = showSearchOptions && (searchOptions?.category ?? true);
  const showDateRange: boolean = showSearchOptions && (searchOptions?.dateRange ?? true);
  const showTags: boolean = showSearchOptions && (searchOptions?.tags ?? true);
  const showSort: boolean = showSearchOptions && (searchOptions?.sort ?? true);
  const activeRequest: PageRequest = useMemo((): PageRequest => ({
    page: request.page ?? FIRST_PAGE,
    query: request.query,
    options: {
      category: showCategory ? request.options.category : defaultOptions.category,
      from: showDateRange ? request.options.from : defaultOptions.from,
      to: showDateRange ? request.options.to : defaultOptions.to,
      tags: showTags ? request.options.tags : defaultOptions.tags,
      sort: showSort ? request.options.sort : defaultOptions.sort,
    },
  }), [request, showCategory, showDateRange, showTags, showSort]);
  const hasCriteria: boolean = hasSearchCriteria(activeRequest.query, activeRequest.options);
  const currentResponse: SearchResponse | undefined = response?.request === activeRequest ? response : undefined;

  useEffect((): (() => void) | undefined => {
    if (!hasCriteria) {
      setResponse(undefined);
      setArticle(undefined);
      return;
    }

    const controller: AbortController = new AbortController();
    articleService.searchArticles(activeRequest.query, activeRequest.options, controller.signal, activeRequest.page)
      .then((result: ArticlePage): void => {
        if (!controller.signal.aborted) {
          setResponse({ request: activeRequest, ...result });
        }
      })
      .catch((): void => {
        if (!controller.signal.aborted) {
          setResponse({
            request: activeRequest,
            articles: [], total: 0,
            error: "The search could not be completed. Please try again.",
          });
        }
      });
    return (): void => controller.abort();
  }, [activeRequest, articleService, hasCriteria]);

  function changeInput(value: string): void {
    setInput(value);
    // Clear a submitted query immediately, but wait for submission before applying new text.
    if (!value.trim() && request.query) {
      setRequest((previous: SearchRequest): SearchRequest => ({ options: previous.options, query: "" }));
    }
  }

  function runSearch(entry: SearchRequest): void {
    setInput(entry.query);
    setRequest({ ...entry });
    setHistory((previous: SearchRequest[]): SearchRequest[] => rememberSearch(previous, entry));
  }

  function submitSearch(value: string): void {
    runSearch({ query: value.trim(), options: activeRequest.options });
  }

  function setOptions(options: SearchOptions): void {
    setRequest((previous: SearchRequest): SearchRequest => ({ query: previous.query, options }));
  }

  function changePage(page: number): void {
    setArticle(undefined);
    setRequest({ ...request, page });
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
    hasCriteria,
    query: request.query,
    options: activeRequest.options,
    visibleOptions: Object.values(visibleOptions).some(Boolean) ? visibleOptions : undefined,
    valuesReloadKey,
    page: activeRequest.page ?? FIRST_PAGE,
    total: currentResponse?.total ?? 0,
    changePage,
    articles: currentResponse?.articles,
    error: currentResponse?.error,
    article,
    history,
    rerunSearch: runSearch,
    setInput: changeInput,
    submitSearch,
    setOptions,
    retrySearch,
    selectArticle: setArticle,
    loadSuggestions,
  };
}
