import "@mantine/core/styles.css";
import "@mantine/dates/styles.css";
import "./app.css";
import { MantineProvider } from "@mantine/core";
import type { JSX } from "react";
import { DEFAULT_SEARCH_PAGE_ID } from "./api/pageConfigurationApi";
import { ConfiguredSearchPage, type ConfiguredSearchPageProps } from "./pages/ConfiguredSearchPage";
import { theme } from "./theme";

type AppProps = Omit<ConfiguredSearchPageProps, "pageId"> & { pageId?: string };

export default function App({ pageId = DEFAULT_SEARCH_PAGE_ID, ...props }: AppProps): JSX.Element {
  return (
    <MantineProvider theme={theme}>
      <ConfiguredSearchPage key={pageId} pageId={pageId} {...props} />
    </MantineProvider>
  );
}
