// @vitest-environment jsdom
/* Tests search recovery, request cancellation, recent searches, and article focus restoration. */

import { MantineProvider } from "@mantine/core";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import type { Article, IArticleService } from "../../services/interfaces/articleService";
import type { IServices } from "../../services/interfaces/services";
import { createServices } from "../../services/serviceFactory";
import { ServiceProvider } from "../../services/ServiceProvider";
import { KnowledgeSearch } from "./KnowledgeSearch";

const article: Article = {
  id: "KB-100", title: "Reset your password", category: "Account", tags: ["Access"],
  content: "Preview paragraph.\n\nFull instructions.", relevanceScore: 98,
  createdDate: "2026-01-01", lastUpdated: "2026-01-02", viewCount: 1200,
};

afterEach((): void => {
  cleanup();
  localStorage.clear();
});

function renderSearch(searchArticles: IArticleService["searchArticles"]): void {
  const services: IServices = createServices({
    articleService: { searchArticles, suggestArticles: vi.fn().mockResolvedValue([]) },
  });
  render(
    <MantineProvider env="test">
      <ServiceProvider services={services}>
        <KnowledgeSearch showSearchOptions={false} />
      </ServiceProvider>
    </MantineProvider>,
  );
}

function submit(query: string): void {
  fireEvent.change(screen.getByLabelText("Search articles", { selector: "input" }), { target: { value: query } });
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
}

it("shows loading and allows a failed search to retry into an empty result", async (): Promise<void> => {
  renderSearch(vi.fn().mockRejectedValueOnce(new Error("Offline")).mockResolvedValueOnce([]));
  expect(screen.getByRole("region", { name: "Search results" }).getAttribute("aria-busy")).toBe("true");
  fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
  await screen.findByRole("heading", { name: "No articles found" });
  expect(screen.queryByRole("alert")).toBeNull();
});

it("opens the full article from its preview and returns focus when closed", async (): Promise<void> => {
  renderSearch(vi.fn().mockResolvedValue([article]));
  const trigger: HTMLElement = await screen.findByRole("button", { name: article.title });
  expect(screen.getByText("Preview paragraph.")).toBeDefined();
  expect(screen.queryByText("Full instructions.")).toBeNull();
  fireEvent.click(trigger);
  const detail: HTMLElement = await screen.findByRole("article", { name: article.title });
  expect(within(detail).getByText("Full instructions.")).toBeDefined();
  fireEvent.click(within(detail).getByRole("button", { name: "Close article" }));
  expect(screen.queryByRole("article")).toBeNull();
  await waitFor((): void => { expect(document.activeElement).toBe(trigger); });
});

it("returns focus to the current result when a search replaces the original button", async (): Promise<void> => {
  renderSearch(vi.fn().mockResolvedValue([article]));
  const original: HTMLElement = await screen.findByRole("button", { name: article.title });
  fireEvent.click(original);
  const detail: HTMLElement = await screen.findByRole("article", { name: article.title });

  submit("reset");
  const current: HTMLElement = await screen.findByRole("button", { name: article.title });
  expect(original.isConnected).toBe(false);
  fireEvent.click(within(detail).getByRole("button", { name: "Close article" }));
  await waitFor((): void => { expect(document.activeElement).toBe(current); });
});

it("cancels an obsolete request and ignores its late response", async (): Promise<void> => {
  const old: PromiseWithResolvers<Article[]> = Promise.withResolvers<Article[]>();
  const search: IArticleService["searchArticles"] = vi.fn()
    .mockReturnValueOnce(old.promise)
    .mockResolvedValueOnce([article]);
  renderSearch(search);
  const signal: AbortSignal = vi.mocked(search).mock.calls[0][2];
  submit("reset");
  expect(signal.aborted).toBe(true);
  await screen.findByRole("button", { name: article.title });
  await act(async (): Promise<void> => { old.resolve([]); });
  expect(screen.getByRole("button", { name: article.title })).toBeDefined();
});

it("starts with empty history, keeps the last five distinct searches and reruns a saved query", async (): Promise<void> => {
  const search: IArticleService["searchArticles"] = vi.fn().mockResolvedValue([]);
  renderSearch(search);
  const history: HTMLElement = screen.getByRole("complementary", { name: "Recent searches" });
  expect(within(history).getByText("No recent searches")).toBeDefined();
  expect(within(history).queryAllByRole("button")).toHaveLength(0);

  for (const query of ["first", "second", "third", "fourth", "fifth", "sixth", " THIRD "]) {
    submit(query);
    await screen.findByRole("heading", { name: "No articles found" });
  }

  expect(within(history).queryByText("No recent searches")).toBeNull();
  const items: HTMLElement[] = within(history).getAllByRole("button");
  expect(items.map((item: HTMLElement): string | null => item.textContent))
    .toEqual(["THIRD", "sixth", "fifth", "fourth", "second"]);
  fireEvent.click(within(history).getByRole("button", { name: "second" }));
  await screen.findByRole("heading", { name: "No articles found" });
  expect(search).toHaveBeenLastCalledWith("second", expect.anything(), expect.any(AbortSignal));
});
