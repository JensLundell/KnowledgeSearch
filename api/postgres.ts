/* Configure the read-only PostgreSQL route with its own article repository. */

import { createArticleRepository } from "../server/repositories/repositoryFactory.js";
import { createSearchGateway } from "../server/searchGateway.js";

export default createSearchGateway("/api/postgres/", createArticleRepository("postgres"));
