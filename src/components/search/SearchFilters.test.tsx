// @vitest-environment jsdom
/* Tests filter visibility, collapsed controls, and recovery from failed category lookups. */

import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { defaultOptions, type SearchOptions } from "../../services/interfaces/articleService";
import type { IListOfValuesService, SearchFilterValues } from "../../services/interfaces/listOfValuesService";
import type { IServices } from "../../services/interfaces/services";
import { createServices } from "../../services/serviceFactory";
import { ServiceProvider } from "../../services/ServiceProvider";
import { SearchFilters } from "./SearchFilters";

afterEach(cleanup);

function renderCategory(
  listOfValuesService: IListOfValuesService,
  options: SearchOptions = defaultOptions,
  onChange: (next: SearchOptions) => void = vi.fn(),
): void {
  const services: IServices = createServices({ listOfValuesService });

  render(
    <MantineProvider env="test">
      <ServiceProvider services={services}>
        <SearchFilters
          options={options}
          valuesReloadKey={0}
          visibleOptions={{ category: true, dateRange: false, tags: false, sort: false }}
          onChange={onChange}
        />
      </ServiceProvider>
    </MantineProvider>,
  );
}

it("loads only the configured filter and hides Reset while collapsed", async (): Promise<void> => {
  const category: string = "Test category";
  const listOfValuesService: IListOfValuesService = {
    getSearchValues: async (): Promise<SearchFilterValues> => ({ categories: [category], tags: [] }),
  };
  renderCategory(listOfValuesService);

  expect(await screen.findByRole("option", { name: category })).toBeDefined();
  expect(screen.queryByLabelText("Tags")).toBeNull();
  expect(screen.queryByLabelText("Sort by")).toBeNull();
  const toggle: HTMLElement = screen.getByRole("button", { name: "Search options" });
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByText("Reset options")).toBeNull();
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByRole("button", { name: "Reset options" })).toBeDefined();
  expect(fetch).not.toHaveBeenCalled();
});

it("retries failed category lookups and restores the selected value", async (): Promise<void> => {
  const category: string = "Billing";
  const listOfValuesService: IListOfValuesService = {
    getSearchValues: vi.fn<IListOfValuesService["getSearchValues"]>()
      .mockRejectedValueOnce(new Error("Unavailable"))
      .mockResolvedValueOnce({ categories: [category], tags: [] }),
  };
  const onChange: (options: SearchOptions) => void = vi.fn();
  renderCategory(listOfValuesService, { ...defaultOptions, category }, onChange);

  fireEvent.click(await screen.findByRole("button", { name: "Retry loading choices" }));
  await screen.findByRole("option", { name: category, selected: true });
  expect(screen.queryByRole("alert")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Reset options" }));
  expect(onChange).toHaveBeenCalledWith(defaultOptions);
});
