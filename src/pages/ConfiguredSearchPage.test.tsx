// @vitest-environment jsdom
/* Tests configuration retries and verifies that only requested sections and filters appear. */

import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { PageSection, type IPageConfigurationService, type PageConfiguration } from "../services/interfaces/pageConfigurationService";
import type { IServices } from "../services/interfaces/services";
import { createServices } from "../services/serviceFactory";
import { ServiceProvider } from "../services/ServiceProvider";
import { ConfiguredSearchPage } from "./ConfiguredSearchPage";

afterEach(cleanup);

it("retries configuration and renders only the requested sections and filters", async (): Promise<void> => {
  const page: PageConfiguration = {
    id: "support", title: "Support Library", description: "Browse help articles",
    sections: [PageSection.Heading, PageSection.SearchOptions], filters: ["sort"],
  };
  const services: IServices = createServices({
    pageConfigurationService: {
      loadPageConfiguration: vi.fn<IPageConfigurationService["loadPageConfiguration"]>()
        .mockRejectedValueOnce(new Error("Offline"))
        .mockResolvedValueOnce(page),
    },
    articleService: { searchArticles: vi.fn().mockResolvedValue([]), suggestArticles: vi.fn() },
    listOfValuesService: { getSearchValues: vi.fn() },
  });

  render(
    <MantineProvider env="test">
      <ServiceProvider services={services}>
        <ConfiguredSearchPage pageId={page.id} />
      </ServiceProvider>
    </MantineProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
  await screen.findByRole("heading", { name: page.title });
  expect(screen.getByLabelText("Sort by")).toBeDefined();
  expect(screen.queryByLabelText("Category")).toBeNull();
  expect(screen.queryByRole("banner")).toBeNull();
  expect(screen.queryByRole("search")).toBeNull();
  expect(screen.queryByText("Recent searches")).toBeNull();
  expect(services.listOfValuesService.getSearchValues).not.toHaveBeenCalled();
});
