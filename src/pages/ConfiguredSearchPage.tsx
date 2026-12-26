/* Displays the configured search page or a loading indicator and retry prompt as appropriate. */

import { Alert, Button, Group, Loader, Text } from "@mantine/core";
import type { JSX } from "react";
import { KnowledgeSearch } from "../components/search/KnowledgeSearch";
import { Header } from "../shell/Header";
import {
  useConfiguredSearchPage,
  type ConfiguredSearchPageProps,
  type ConfiguredSearchPageViewModel,
} from "./useConfiguredSearchPage";

export type { ConfiguredSearchPageProps } from "./useConfiguredSearchPage";

export function ConfiguredSearchPage(props: ConfiguredSearchPageProps): JSX.Element {
  const vm: ConfiguredSearchPageViewModel = useConfiguredSearchPage(props);

  if (vm.status === "loading") {
    return (
      <main className="workspace" aria-busy="true">
        <Group role="status">
          <Loader size="sm" />
          <Text>Loading search page…</Text>
        </Group>
      </main>
    );
  }

  if (vm.status === "error") {
    return (
      <>
        {props.showHeader !== false && <Header />}
        <main className="workspace">
          <Alert color="red" title="Search page unavailable" role="alert">
            <Text size="sm">The page configuration could not be loaded.</Text>
            <Button mt="sm" size="xs" variant="light" color="red" onClick={vm.retry}>Try again</Button>
          </Alert>
        </main>
      </>
    );
  }

  return (
    <>
      {vm.showHeader && <Header />}
      <main className="workspace">
        <KnowledgeSearch {...vm.searchProps} />
      </main>
    </>
  );
}
