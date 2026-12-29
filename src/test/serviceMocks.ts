/* Creates isolated article mocks and returns a fresh JSON response on each mocked fetch. */

import { vi } from "vite-plus/test";
import type { IArticleService } from "../services/interfaces/articleService";

export function mockArticleService(
  searchArticles: IArticleService["searchArticles"] = vi.fn().mockResolvedValue({ articles: [], total: 0 }),
): IArticleService {
  return { searchArticles, suggestArticles: vi.fn().mockResolvedValue([]) };
}

export function mockJsonFetch(data: unknown): void {
  vi.stubGlobal("fetch", vi.fn(async (): Promise<Response> => Response.json(data)));
}
