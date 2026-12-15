/* Selects local JSON files or hosted Swagger endpoints for one set of mock services. */

export type MockEndpoints = {
  articles: string;
  filterValues: string;
  page: (pageId: string) => string;
};

const LOCAL_MODE: string = "local";
const HOSTED_MODE: string = "remote-mock";
const ARTICLES_PATH: string = "api/articles.json";

export function createMockEndpoints(): MockEndpoints {
  const mode: string = import.meta.env.VITE_API_MODE?.trim() || LOCAL_MODE;
  if (mode === LOCAL_MODE) {
    const root: string = import.meta.env.BASE_URL;
    return {
      articles: root + ARTICLES_PATH,
      filterValues: root + "api/list-of-values.json",
      page: (pageId: string): string => root + "api/pages/" + encodeURIComponent(pageId) + ".json",
    };
  }

  if (mode !== HOSTED_MODE) {
    throw new Error(`Unsupported VITE_API_MODE. Choose ${LOCAL_MODE} or ${HOSTED_MODE}.`);
  }
  const baseUrl: string | undefined = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, "");
  if (!baseUrl) throw new Error(`VITE_API_BASE_URL is required in ${HOSTED_MODE} mode.`);
  return {
    articles: baseUrl + "/" + ARTICLES_PATH,
    filterValues: baseUrl + "/list-of-values",
    page: (pageId: string): string => baseUrl + "/pages/" + encodeURIComponent(pageId),
  };
}
