/* Select a backend article store and support typed per-method overrides for isolated tests. */

import type { IArticleRepository } from "./interfaces/articleRepository.js";
import { createMockArticleRepository } from "./implementations/mockArticleRepository.js";
import { createOracleArticleRepository } from "./implementations/oracleArticleRepository.js";
import { createPostgresArticleRepository } from "./implementations/postgresArticleRepository.js";

type Provider = "oracle" | "postgres" | "mock";
const providers: Record<Provider, () => IArticleRepository> = {
  oracle: createOracleArticleRepository,
  postgres: createPostgresArticleRepository,
  mock: createMockArticleRepository,
};

export function createArticleRepository(
  provider: Provider,
  overrides: Partial<IArticleRepository> = {},
): IArticleRepository {
  return { ...providers[provider](), ...overrides };
}
