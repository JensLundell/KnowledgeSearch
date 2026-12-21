/* Resolves a page-level mode override and the trusted endpoints for each data source. */

export type MockEndpoints = {
  filterValues: string;
  page: (pageId: string) => string;
} & ({ articles: string } | { backendRoot: string });

const LOCAL_MODE: string = "local";
const HOSTED_MODE: string = "remote-mock";
const BACKEND_MODE: string = "backend";
const MODE_PARAMETER: string = "apiMode";
const ARTICLES_PATH: string = "api/articles.json";
const BACKEND_ROOT: string = "/api/v1";

function selectedMode(): string {
  const override: string | null = new URLSearchParams(globalThis.location?.search).get(MODE_PARAMETER);
  if (override === LOCAL_MODE || override === HOSTED_MODE || override === BACKEND_MODE) return override;
  return import.meta.env.VITE_API_MODE?.trim() || LOCAL_MODE;
}

export function createMockEndpoints(): MockEndpoints {
  const mode: string = selectedMode();
  if (mode === LOCAL_MODE) {
    const root: string = import.meta.env.BASE_URL;
    return {
      articles: root + ARTICLES_PATH,
      filterValues: root + "api/list-of-values.json",
      page: (pageId: string): string => root + "api/pages/" + encodeURIComponent(pageId) + ".json",
    };
  }

  if (mode !== HOSTED_MODE && mode !== BACKEND_MODE) {
    throw new Error(`Unsupported VITE_API_MODE. Choose ${LOCAL_MODE}, ${HOSTED_MODE} or ${BACKEND_MODE}.`);
  }
  const baseUrl: string | undefined = mode === BACKEND_MODE
    ? BACKEND_ROOT
    : import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, "");
  if (!baseUrl) throw new Error(`VITE_API_BASE_URL is required in ${HOSTED_MODE} mode.`);
  return {
    ...(mode === BACKEND_MODE ? { backendRoot: baseUrl } : { articles: baseUrl + "/" + ARTICLES_PATH }),
    filterValues: baseUrl + "/list-of-values",
    page: (pageId: string): string => baseUrl + "/pages/" + encodeURIComponent(pageId),
  };
}
