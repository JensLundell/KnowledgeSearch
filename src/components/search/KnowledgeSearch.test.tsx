// @vitest-environment jsdom
/* Tests search recovery, request cancellation, recent searches, and article focus restoration. */

import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import type { Article, ArticlePage, IArticleService } from "../../services/interfaces/articleService";
import type { IServices } from "../../services/interfaces/services";
import { createServices } from "../../services/serviceFactory";
import { mockArticleService } from "../../test/serviceMocks";
import { renderWithServices } from "../../test/renderWithServices";
import { clickRetry, searchInput } from "../../test/searchControls";
import { KnowledgeSearch } from "./KnowledgeSearch";

const article: Article = {
  id: "KB-100", title: "Reset your password", category: "Account", tags: ["Access"],
  content: "Preview paragraph.\n\nFull instructions.", relevanceScore: 98,
  createdDate: "2026-01-01", lastUpdated: "2026-01-02", viewCount: 1200,
};

function renderSearch(searchArticles: IArticleService["searchArticles"]): void {
  const services: IServices = createServices({
    articleService: mockArticleService(searchArticles),
  });
  renderWithServices(<KnowledgeSearch showSearchOptions={false} />, services);
}

async function renderArticleResult(): Promise<HTMLElement> {
  renderSearch(vi.fn().mockResolvedValue({ articles: [article], total: 1 }));
  submit("password");
  return screen.findByRole("button", { name: article.title });
}

async function openArticle(trigger: HTMLElement): Promise<HTMLElement> {
  fireEvent.click(trigger);
  return screen.findByRole("article", { name: article.title });
}

function closeArticle(detail: HTMLElement): void {
  fireEvent.click(within(detail).getByRole("button", { name: "Close article" }));
}

function submit(query: string): void {
  fireEvent.change(searchInput(), { target: { value: query } });
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
}

it("skips blank searches and aborts a pending request when the query is cleared", async (): Promise<void> => {
  const pending: PromiseWithResolvers<ArticlePage> = Promise.withResolvers<ArticlePage>();
  const search: IArticleService["searchArticles"] = vi.fn().mockReturnValue(pending.promise);
  renderSearch(search);
  expect(screen.getByText("Enter a search term to find articles.")).toBeDefined();
  submit("   ");
  expect(search).not.toHaveBeenCalled();

  submit("password");
  const signal: AbortSignal = vi.mocked(search).mock.calls[0][2];
  fireEvent.change(searchInput(), { target: { value: "" } });
  expect(signal.aborted).toBe(true);
  await act(async (): Promise<void> => { pending.resolve({ articles: [article], total: 1 }); });
  expect(search).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("region", { name: "Search results" })).toBeNull();
  expect(screen.getByText("Enter a search term to find articles.")).toBeDefined();
});

it("closes the article when clearing the last criterion and keeps the recent search", async (): Promise<void> => {
  await openArticle(await renderArticleResult());
  fireEvent.change(searchInput(), { target: { value: "" } });
  expect(screen.queryByRole("article")).toBeNull();
  expect(screen.getByRole("button", { name: "password" })).toBeDefined();
});

it("shows loading and allows a failed search to retry into an empty result", async (): Promise<void> => {
  renderSearch(vi.fn().mockRejectedValueOnce(new Error("Offline")).mockResolvedValueOnce({ articles: [], total: 0 }));
  submit("reset");
  expect(screen.getByRole("region", { name: "Search results" }).getAttribute("aria-busy")).toBe("true");
  await clickRetry();
  await screen.findByRole("heading", { name: "No articles found" });
  expect(screen.queryByRole("alert")).toBeNull();
});

it("opens the full article from its preview and returns focus when closed", async (): Promise<void> => {
  const trigger: HTMLElement = await renderArticleResult();
  expect(screen.getByText("Preview paragraph.")).toBeDefined();
  expect(screen.queryByText("Full instructions.")).toBeNull();
  const detail: HTMLElement = await openArticle(trigger);
  expect(within(detail).getByText("Full instructions.")).toBeDefined();
  closeArticle(detail);
  expect(screen.queryByRole("article")).toBeNull();
  await waitFor((): void => { expect(document.activeElement).toBe(trigger); });
});

it("loads a preview on demand, retries a failed read and aborts it on close", async (): Promise<void> => {
  const pending: PromiseWithResolvers<string> = Promise.withResolvers<string>();
  const loadContent: (signal: AbortSignal) => Promise<string> = vi.fn()
    .mockRejectedValueOnce(new Error("Unavailable"))
    .mockReturnValueOnce(pending.promise);
  const { content, ...metadata }: Article = article;
  renderSearch(vi.fn().mockResolvedValue({ articles: [{ ...metadata, preview: "Matched text", loadContent }], total: 1 }));
  submit("password");
  await screen.findByText("Matched text");
  expect(loadContent).not.toHaveBeenCalled();
  const detail: HTMLElement = await openArticle(screen.getByRole("button", { name: article.title }));
  await clickRetry();
  const signal: AbortSignal = vi.mocked(loadContent).mock.calls[1][0];
  expect(signal.aborted).toBe(false);
  closeArticle(detail);
  expect(signal.aborted).toBe(true);
  await act(async (): Promise<void> => { pending.resolve(content); });
  expect(screen.queryByRole("article")).toBeNull();
});

it("returns focus to the current result when a search replaces the original button", async (): Promise<void> => {
  const original: HTMLElement = await renderArticleResult();
  const detail: HTMLElement = await openArticle(original);

  submit("reset");
  const current: HTMLElement = await screen.findByRole("button", { name: article.title });
  expect(original.isConnected).toBe(false);
  closeArticle(detail);
  await waitFor((): void => { expect(document.activeElement).toBe(current); });
});

it("cancels an obsolete request and ignores its late response", async (): Promise<void> => {
  const old: PromiseWithResolvers<ArticlePage> = Promise.withResolvers<ArticlePage>();
  const search: IArticleService["searchArticles"] = vi.fn()
    .mockReturnValueOnce(old.promise)
    .mockResolvedValueOnce({ articles: [article], total: 1 });
  renderSearch(search);
  submit("password");
  const signal: AbortSignal = vi.mocked(search).mock.calls[0][2];
  submit("reset");
  expect(signal.aborted).toBe(true);
  await screen.findByRole("button", { name: article.title });
  await act(async (): Promise<void> => { old.resolve({ articles: [], total: 0 }); });
  expect(screen.getByRole("button", { name: article.title })).toBeDefined();
});

it("starts with empty history, keeps the last five distinct searches and reruns a saved query", async (): Promise<void> => {
  const search: IArticleService["searchArticles"] = vi.fn().mockResolvedValue({ articles: [], total: 0 });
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
  expect(search).toHaveBeenLastCalledWith("second", expect.anything(), expect.any(AbortSignal), 1);
});
