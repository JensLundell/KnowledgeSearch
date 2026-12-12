import { Alert, Button, Group, Loader, Text } from "@mantine/core";
import { useEffect, useState } from "react";
import type { Dispatch, JSX, SetStateAction } from "react";
import { KnowledgeSearch } from "../components/search/KnowledgeSearch";
import { loadPageConfiguration, PageSection, type PageConfiguration, type SearchOptionsVisibility } from "../api/pageConfigurationApi";
import { Header } from "../shell/Header";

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

export function ConfiguredSearchPage({
  pageId, showHeader, showSearchBar, showSearchOptions, searchOptions, showRecentSearches,
}: ConfiguredSearchPageProps): JSX.Element {
  const [state, setState]: [ConfigurationState, Dispatch<SetStateAction<ConfigurationState>>] =
    useState<ConfigurationState>({ status: "loading" });
  const [attempt, setAttempt]: [number, Dispatch<SetStateAction<number>>] = useState(0);

  useEffect((): (() => void) => {
    const controller: AbortController = new AbortController();
    loadPageConfiguration(pageId, controller.signal)
      .then((config: PageConfiguration): void => {
        if (!controller.signal.aborted) setState({ status: "ready", config });
      })
      .catch((): void => {
        if (!controller.signal.aborted) setState({ status: "error" });
      });
    return (): void => controller.abort();
  }, [pageId, attempt]);

  function retry(): void {
    setState({ status: "loading" });
    setAttempt((previous: number): number => previous + 1);
  }

  if (state.status === "loading") {
    return (
      <main className="workspace" aria-busy="true">
        <Group role="status">
          <Loader size="sm" />
          <Text>Loading search page…</Text>
        </Group>
      </main>
    );
  }

  if (state.status === "error") {
    return (
      <main className="workspace">
        <Alert color="red" title="Search page unavailable" role="alert">
          <Text size="sm">The page configuration could not be loaded.</Text>
          <Button mt="sm" size="xs" variant="light" color="red" onClick={retry}>Try again</Button>
        </Alert>
      </main>
    );
  }

  const { config }: { config: PageConfiguration } = state;
  const visibleFilters: Required<SearchOptionsVisibility> = {
    category: searchOptions?.category ?? config.filters.includes("category"),
    dateRange: searchOptions?.dateRange ?? config.filters.includes("dateRange"),
    tags: searchOptions?.tags ?? config.filters.includes("tags"),
    sort: searchOptions?.sort ?? config.filters.includes("sort"),
  };

  return (
    <>
      {(showHeader ?? config.sections.includes(PageSection.Header)) && <Header />}
      <main className="workspace">
        <KnowledgeSearch
          title={config.title}
          description={config.description}
          showHeading={config.sections.includes(PageSection.Heading)}
          showSearchBar={showSearchBar ?? config.sections.includes(PageSection.SearchBar)}
          showSearchOptions={showSearchOptions ?? config.sections.includes(PageSection.SearchOptions)}
          showRecentSearches={showRecentSearches ?? config.sections.includes(PageSection.RecentSearches)}
          searchOptions={visibleFilters}
        />
      </main>
    </>
  );
}
