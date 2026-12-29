/* Maps the active API mode to trusted page, lookup and article endpoints. */

import { ApiMode, selectedMode, swaggerBaseUrl } from "../apiMode";

export type BackendEndpoints = { backendRoot: string };
export type ArticleEndpoints = { articles: string; articleTerms?: string; cacheArticles: boolean };
export type MockEndpoints = {
  filterValues: string;
  page: (pageId: string) => string;
} & (ArticleEndpoints | BackendEndpoints);

const ARTICLES_PATH: string = "api/articles.json";
const BACKEND_ROOT: string = "/api/v1";
const DATABASE_ROOTS: Record<ApiMode.Oracle | ApiMode.Postgres, string> = {
  [ApiMode.Oracle]: "/api/oracle",
  [ApiMode.Postgres]: "/api/postgres",
};

export function createMockEndpoints(): MockEndpoints {
  const mode: ApiMode = selectedMode();
  if (mode === ApiMode.Local) {
    const root: string = import.meta.env.BASE_URL;
    return {
      articles: root + ARTICLES_PATH,
      articleTerms: root + "api/article-terms.json",
      cacheArticles: true,
      filterValues: root + "api/list-of-values.json",
      page: (pageId: string): string => root + "api/pages/" + encodeURIComponent(pageId) + ".json",
    };
  }

  if (mode !== ApiMode.Swagger) {
    const backendRoot: string = mode === ApiMode.Backend ? BACKEND_ROOT : DATABASE_ROOTS[mode];
    return {
      backendRoot,
      filterValues: backendRoot + "/list-of-values",
      page: (pageId: string): string => BACKEND_ROOT + "/pages/" + encodeURIComponent(pageId),
    };
  }

  const baseUrl: string | undefined = swaggerBaseUrl();
  if (!baseUrl) throw new Error(`VITE_API_BASE_URL is required in ${ApiMode.Swagger} mode.`);
  return {
    articles: baseUrl + "/" + ARTICLES_PATH,
    cacheArticles: false,
    filterValues: baseUrl + "/list-of-values",
    page: (pageId: string): string => baseUrl + "/pages/" + encodeURIComponent(pageId),
  };
}
