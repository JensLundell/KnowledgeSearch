/* Loads page configuration and translates enabled sections and filters into view properties. */

import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import type { KnowledgeSearchProps } from "../components/search/KnowledgeSearch";
import { PageSection, type PageConfiguration, type SearchOptionsVisibility } from "../services/interfaces/pageConfigurationService";
import type { IServices } from "../services/interfaces/services";
import { useServices } from "../services/useServices";

export type ConfiguredSearchPageProps = {
  pageId: string;
  showHeader?: boolean;
  showSearchBar?: boolean;
  showSearchOptions?: boolean;
  searchOptions?: SearchOptionsVisibility;
  showRecentSearches?: boolean;
};

type ConfigurationState =
  | { status: "loading" }
  | { status: "ready"; config: PageConfiguration }
  | { status: "error" };

export type ConfiguredSearchPageViewModel =
  | { status: "loading" }
  | { status: "error"; retry: () => void }
  | { status: "ready"; showHeader: boolean; searchProps: KnowledgeSearchProps };

export function useConfiguredSearchPage({
  pageId, showHeader, showSearchBar, showSearchOptions, searchOptions, showRecentSearches,
}: ConfiguredSearchPageProps): ConfiguredSearchPageViewModel {
  const { pageConfigurationService }: IServices = useServices();
  const [state, setState]: [ConfigurationState, Dispatch<SetStateAction<ConfigurationState>>] =
    useState<ConfigurationState>({ status: "loading" });
  const [attempt, setAttempt]: [number, Dispatch<SetStateAction<number>>] = useState(0);

  useEffect((): (() => void) => {
    const controller: AbortController = new AbortController();
    pageConfigurationService.loadPageConfiguration(pageId, controller.signal)
      .then((config: PageConfiguration): void => {
        if (!controller.signal.aborted) setState({ status: "ready", config });
      })
      .catch((): void => {
        if (!controller.signal.aborted) setState({ status: "error" });
      });
    return (): void => controller.abort();
  }, [pageId, attempt, pageConfigurationService]);

  function retry(): void {
    setState({ status: "loading" });
    setAttempt((previous: number): number => previous + 1);
  }

  if (state.status === "loading") return state;
  if (state.status === "error") return { status: "error", retry };

  const { config }: { config: PageConfiguration } = state;
  const visibleFilters: Required<SearchOptionsVisibility> = {
    category: searchOptions?.category ?? config.filters.includes("category"),
    dateRange: searchOptions?.dateRange ?? config.filters.includes("dateRange"),
    tags: searchOptions?.tags ?? config.filters.includes("tags"),
    sort: searchOptions?.sort ?? config.filters.includes("sort"),
  };

  return {
    status: "ready",
    showHeader: showHeader ?? config.sections.includes(PageSection.Header),
    searchProps: {
      title: config.title,
      description: config.description,
      showHeading: config.sections.includes(PageSection.Heading),
      showSearchBar: showSearchBar ?? config.sections.includes(PageSection.SearchBar),
      showSearchOptions: showSearchOptions ?? config.sections.includes(PageSection.SearchOptions),
      searchOptions: visibleFilters,
      showRecentSearches: showRecentSearches ?? config.sections.includes(PageSection.RecentSearches),
    },
  };
}
