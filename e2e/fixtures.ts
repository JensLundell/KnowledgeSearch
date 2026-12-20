/* Provides a fresh Knowledge Search page object for each scenario. */

import type { Page, PlaywrightTestArgs, PlaywrightTestOptions } from "@playwright/test";
import { createBdd, test as base, type BddTestFixtures } from "playwright-bdd";
import { KnowledgeSearchPage } from "./pages/knowledgeSearchPage";

export type Browser = { page: Page };
export type SearchFixtures = { search: KnowledgeSearchPage };
type TestArgs = PlaywrightTestArgs & PlaywrightTestOptions & BddTestFixtures & SearchFixtures;
type UseSearchPage = (search: KnowledgeSearchPage) => Promise<void>;

export const test: ReturnType<typeof base.extend<SearchFixtures>> = base.extend<SearchFixtures>({
  search: async ({ page }: Browser, use: UseSearchPage): Promise<void> => {
    await use(new KnowledgeSearchPage(page));
  },
});

export const { Given, When, Then }: ReturnType<typeof createBdd<TestArgs>> = createBdd(test);
