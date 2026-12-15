// @vitest-environment jsdom
/* Checks that hiding filters excludes their values from requests while preserving selections. */

import { act, cleanup, renderHook, waitFor, type RenderHookResult } from "@testing-library/react";
import type { JSX, ReactNode } from "react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { defaultOptions, type SearchOptions } from "../../services/interfaces/articleService";
import type { IServices } from "../../services/interfaces/services";
import { createServices } from "../../services/serviceFactory";
import { ServiceProvider } from "../../services/ServiceProvider";
import { useKnowledgeSearch, type KnowledgeSearchOptions, type KnowledgeSearchViewModel } from "./useKnowledgeSearch";

afterEach(cleanup);

it("excludes hidden filters from requests and restores their values when shown again", async (): Promise<void> => {
  const services: IServices = createServices({
    articleService: { searchArticles: vi.fn().mockResolvedValue([]), suggestArticles: vi.fn() },
  });
  const hook: RenderHookResult<KnowledgeSearchViewModel, KnowledgeSearchOptions> = renderHook(useKnowledgeSearch, {
    initialProps: {},
    wrapper: ({ children }: { children: ReactNode }): JSX.Element => (
      <ServiceProvider services={services}>{children}</ServiceProvider>
    ),
  });
  const options: SearchOptions = { ...defaultOptions, category: "Billing", tags: ["Refunds"] };
  act((): void => hook.result.current.setOptions(options));
  hook.rerender({ searchOptions: { category: false } });
  expect(services.articleService.searchArticles).toHaveBeenLastCalledWith(
    "", { ...options, category: "" }, expect.any(AbortSignal),
  );

  hook.rerender({ showSearchOptions: false });
  expect(hook.result.current.visibleOptions).toBeUndefined();
  expect(hook.result.current.options).toEqual(defaultOptions);

  hook.rerender({});
  await waitFor((): void => { expect(hook.result.current.articles).toEqual([]); });
  expect(services.articleService.searchArticles).toHaveBeenLastCalledWith("", options, expect.any(AbortSignal));
});
