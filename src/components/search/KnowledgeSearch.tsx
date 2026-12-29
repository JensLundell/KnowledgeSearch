/* Arranges search controls and resizable panes and restores focus when an article closes. */

import { Paper, Skeleton, Splitter, Text, Title } from "@mantine/core";
import type { SplitterPaneSize } from "@mantine/hooks";
import { lazy, Suspense, useRef, useState } from "react";
import type { Dispatch, JSX, LazyExoticComponent, RefObject, SetStateAction } from "react";
import { ArticleResults } from "./ArticleResults";
import { RecentSearches } from "./RecentSearches";
import { SearchBar } from "./SearchBar";
import { SearchFilters } from "./SearchFilters";
import { useKnowledgeSearch, type KnowledgeSearchOptions, type KnowledgeSearchViewModel } from "./useKnowledgeSearch";

const ArticleDetail: LazyExoticComponent<typeof import("../article/ArticleDetail").default> =
  lazy((): Promise<typeof import("../article/ArticleDetail")> => import("../article/ArticleDetail"));

const TOTAL_PANE_PERCENT: number = 100;
const RESULTS_PANE_DEFAULT_PERCENT: number = TOTAL_PANE_PERCENT / 3;
const RESULTS_PANE_MIN_PERCENT: number = 30;
const RESULTS_PANE_MAX_PERCENT: number = 66;
const RESULTS_WITH_HISTORY_PERCENT: number = 74;
const SPLITTER_KEYBOARD_STEP_PERCENT: number = 2;

export type KnowledgeSearchProps = KnowledgeSearchOptions & {
  title?: string;
  description?: string;
  showHeading?: boolean;
  showSearchBar?: boolean;
  showRecentSearches?: boolean;
};

export function KnowledgeSearch({
  title = "Knowledge Article Search",
  description = "Find support articles, policies, and troubleshooting guides.",
  showHeading = true,
  showSearchBar = true,
  showRecentSearches = true,
  ...options
}: KnowledgeSearchProps): JSX.Element {
  const vm: KnowledgeSearchViewModel = useKnowledgeSearch(options);
  const { article, selectArticle }: KnowledgeSearchViewModel = vm;
  const [articlePaneSizes, setArticlePaneSizes]: [SplitterPaneSize[], Dispatch<SetStateAction<SplitterPaneSize[]>>] =
    useState<SplitterPaneSize[]>([RESULTS_PANE_DEFAULT_PERCENT, TOTAL_PANE_PERCENT - RESULTS_PANE_DEFAULT_PERCENT]);
  const resultsHeading: RefObject<HTMLHeadingElement | null> = useRef<HTMLHeadingElement>(null);
  const articleTrigger: RefObject<HTMLButtonElement | null> = useRef<HTMLButtonElement>(null);

  function closeArticle(): void {
    const trigger: HTMLButtonElement | null = articleTrigger.current;
    selectArticle(undefined);
    requestAnimationFrame((): void => {
      if (trigger?.isConnected) trigger.focus();
      else resultsHeading.current?.focus();
    });
  }

  const filtersAvailable: boolean = Boolean(vm.visibleOptions?.category || vm.visibleOptions?.dateRange || vm.visibleOptions?.tags);
  const prompt: string = showSearchBar
    ? filtersAvailable ? "Enter a search term or select a filter to find articles." : "Enter a search term to find articles."
    : filtersAvailable ? "Select a filter to find articles." : "No search criteria selected.";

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
        <SearchBar
          value={vm.input}
          onChange={vm.setInput}
          onSearch={vm.submitSearch}
          loadSuggestions={vm.loadSuggestions}
        />
      )}
      {vm.visibleOptions && (
        <SearchFilters
          options={vm.options}
          valuesReloadKey={vm.valuesReloadKey}
          visibleOptions={vm.visibleOptions}
          onChange={vm.setOptions}
        />
      )}

      <Splitter
        className="results-layout"
        classNames={{ handle: "article-divider" }}
        attributes={{ handle: { "aria-label": "Resize results and article panes" } }}
        data-idle={!vm.hasCriteria || undefined}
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
          {vm.hasCriteria ? (
            <ArticleResults
              articles={vm.articles}
              page={vm.page}
              total={vm.total}
              onPageChange={vm.changePage}
              query={vm.query}
              error={vm.error}
              selectedArticleId={article?.id}
              headingRef={resultsHeading}
              selectedButtonRef={articleTrigger}
              onOpen={selectArticle}
              onRetry={vm.retrySearch}
            />
          ) : (
            <Paper withBorder className="empty-results">
              <Text role="status" size="sm" c="var(--text-muted)">{prompt}</Text>
            </Paper>
          )}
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
              <RecentSearches history={vm.history} onSearch={vm.rerunSearch} />
            )}
          </Splitter.Pane>
        )}
      </Splitter>
    </>
  );
}
