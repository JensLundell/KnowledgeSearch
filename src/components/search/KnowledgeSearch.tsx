import { Paper, Skeleton, Splitter, Text, Title } from "@mantine/core";
import { useLocalStorage, type SplitterPaneSize, type UseStorageReturnValue } from "@mantine/hooks";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Dispatch, JSX, LazyExoticComponent, RefObject, SetStateAction } from "react";
import { defaultOptions, searchArticles, suggestArticles, type Article, type SearchOptions } from "../../api/articleApi";
import { ArticleResults } from "./ArticleResults";
import { RecentSearches } from "./RecentSearches";
import { SearchBar } from "./SearchBar";
import type { SearchOptionsVisibility } from "../../api/pageConfigurationApi";
import { SearchFilters } from "./SearchFilters";

const ArticleDetail: LazyExoticComponent<typeof import("../article/ArticleDetail").default> =
  lazy((): Promise<typeof import("../article/ArticleDetail")> => import("../article/ArticleDetail"));

type SearchRequest = { query: string; options: SearchOptions };
type SearchResponse = {
  request: SearchRequest;
  articles: Article[];
  error?: string;
};

const SEARCH_HISTORY_STORAGE_KEY: string = "knowledge-search-history";
const MAX_RECENT_SEARCHES: number = 5;

const TOTAL_PANE_PERCENT: number = 100;
const RESULTS_PANE_DEFAULT_PERCENT: number = 57;
const RESULTS_PANE_MIN_PERCENT: number = 39;
const RESULTS_PANE_MAX_PERCENT: number = 66;
const RESULTS_WITH_HISTORY_PERCENT: number = 74;
const SPLITTER_KEYBOARD_STEP_PERCENT: number = 2;

const exampleQueries: string[] = ["Password reset", "Refund", "Order tracking"];

type KnowledgeSearchProps = {
  title?: string;
  description?: string;
  showHeading?: boolean;
  showSearchBar?: boolean;
  showSearchOptions?: boolean;
  searchOptions?: SearchOptionsVisibility;
  showRecentSearches?: boolean;
};

export function KnowledgeSearch({
  title = "Knowledge Article Search",
  description = "Find support articles, policies, and troubleshooting guides.",
  showHeading = true,
  showSearchBar = true,
  showSearchOptions = true,
  searchOptions,
  showRecentSearches = true,
}: KnowledgeSearchProps): JSX.Element {
  const [input, setInput]: [string, Dispatch<SetStateAction<string>>] = useState("");
  const [request, setRequest]: [SearchRequest, Dispatch<SetStateAction<SearchRequest>>] =
    useState({ query: "", options: defaultOptions });
  const [response, setResponse]: [SearchResponse | undefined, Dispatch<SetStateAction<SearchResponse | undefined>>] =
    useState<SearchResponse>();
  const [valuesReloadKey, setValuesReloadKey]: [number, Dispatch<SetStateAction<number>>] = useState(0);
  const [article, setArticle]: [Article | undefined, Dispatch<SetStateAction<Article | undefined>>] =
    useState<Article>();
  const [articlePaneSizes, setArticlePaneSizes]: [SplitterPaneSize[], Dispatch<SetStateAction<SplitterPaneSize[]>>] =
    useState<SplitterPaneSize[]>([RESULTS_PANE_DEFAULT_PERCENT, TOTAL_PANE_PERCENT - RESULTS_PANE_DEFAULT_PERCENT]);
  const resultsHeading: RefObject<HTMLHeadingElement | null> = useRef<HTMLHeadingElement>(null);
  const articleTrigger: RefObject<HTMLButtonElement | null> = useRef<HTMLButtonElement>(null);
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
    searchArticles(activeRequest.query, activeRequest.options, controller.signal)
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
  }, [activeRequest]);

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

  const openArticle: (selected: Article, trigger: HTMLButtonElement) => void = useCallback(
    (selected: Article, trigger: HTMLButtonElement): void => {
      articleTrigger.current = trigger;
      setArticle(selected);
    },
    [],
  );

  function closeArticle(): void {
    setArticle(undefined);
    requestAnimationFrame((): void => {
      if (articleTrigger.current?.isConnected) articleTrigger.current.focus();
      else resultsHeading.current?.focus();
    });
  }

  const retrySearch: () => void = useCallback((): void => {
    setRequest((previous: SearchRequest): SearchRequest => ({ ...previous }));
    setValuesReloadKey((previous: number): number => previous + 1);
  }, []);

  const hasRightPane: boolean = Boolean(article) || showRecentSearches;
  const idlePaneSizes: SplitterPaneSize[] = showRecentSearches
    ? [RESULTS_WITH_HISTORY_PERCENT, TOTAL_PANE_PERCENT - RESULTS_WITH_HISTORY_PERCENT]
    : [TOTAL_PANE_PERCENT];

  return (
    <>
      {showHeading && (
        <div className="page-heading">
          <Title order={1}>{title}</Title>
          {description && <Text>{description}</Text>}
        </div>
      )}

      {showSearchBar && (
        <SearchBar value={input} onChange={setInput} onSearch={submitSearch} loadSuggestions={suggestArticles} />
      )}
      {(showCategory || showDateRange || showTags || showSort) && (
        <SearchFilters
          options={activeRequest.options}
          valuesReloadKey={valuesReloadKey}
          visibleOptions={{ category: showCategory, dateRange: showDateRange, tags: showTags, sort: showSort }}
          onChange={(options: SearchOptions): void => setRequest((previous: SearchRequest): SearchRequest => ({ ...previous, options }))}
        />
      )}

      <Splitter
        className="results-layout"
        classNames={{ handle: "article-divider" }}
        attributes={{ handle: { "aria-label": "Resize results and article panes" } }}
        data-article-open={article ? "" : undefined}
        sizes={article ? articlePaneSizes : idlePaneSizes}
        onSizeChange={setArticlePaneSizes}
        lineSize={3}
        handleColor="gray.3"
        step={SPLITTER_KEYBOARD_STEP_PERCENT}
      >
        <Splitter.Pane
          defaultSize={RESULTS_PANE_DEFAULT_PERCENT}
          min={RESULTS_PANE_MIN_PERCENT}
          max={hasRightPane ? RESULTS_PANE_MAX_PERCENT : TOTAL_PANE_PERCENT}
          className="results-pane"
        >
          <ArticleResults
            articles={currentResponse?.articles}
            query={request.query}
            error={currentResponse?.error}
            selectedArticleId={article?.id}
            headingRef={resultsHeading}
            onOpen={openArticle}
            onRetry={retrySearch}
          />
        </Splitter.Pane>
        {hasRightPane && (
          <Splitter.Pane
            defaultSize={TOTAL_PANE_PERCENT - RESULTS_PANE_DEFAULT_PERCENT}
            min={TOTAL_PANE_PERCENT - RESULTS_PANE_MAX_PERCENT}
            max={TOTAL_PANE_PERCENT - RESULTS_PANE_MIN_PERCENT}
            className="article-pane"
          >
            {article && (
              <Suspense fallback={<Paper withBorder p="lg"><Skeleton height={20} width="70%" /></Paper>}>
                <ArticleDetail article={article} onClose={closeArticle} />
              </Suspense>
            )}
            {showRecentSearches && (
              <RecentSearches history={history} exampleQueries={exampleQueries} onSearch={submitSearch} />
            )}
          </Splitter.Pane>
        )}
      </Splitter>
    </>
  );
}
