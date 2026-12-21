/* Creates a set of services with optional overrides for individual implementations. */

import { createMockEndpoints, type MockEndpoints } from "./implementations/mockEndpoints";
import { createBackendArticleService } from "./implementations/backendArticleService";
import { createArticleService } from "./implementations/articleService";
import { createListOfValuesService } from "./implementations/listOfValuesService";
import { createPageConfigurationService } from "./implementations/pageConfigurationService";
import type { IServices } from "./interfaces/services";

export function createServices(overrides: Partial<IServices> = {}): IServices {
  const endpoints: MockEndpoints = createMockEndpoints();
  return {
    articleService: overrides.articleService ?? ("backendRoot" in endpoints
      ? createBackendArticleService(endpoints.backendRoot)
      : createArticleService(endpoints.articles)),
    listOfValuesService: overrides.listOfValuesService ?? createListOfValuesService(endpoints),
    pageConfigurationService: overrides.pageConfigurationService ?? createPageConfigurationService(endpoints),
  };
}
