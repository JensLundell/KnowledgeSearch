/* Serves published library content and keeps demo draft edits and retirements separate from the source JSON. */

import { isDeepStrictEqual } from "node:util";
import library from "../public/api/articles.json" with { type: "json" };
import type { Article } from "../src/services/interfaces/articleService";
import { idempotencyKey, Problem, queryFields, requireId, schema, utcDate } from "./http.js";
import type { SearchRecord } from "./search.js";
import { day, mappingLifetime, type DemoStore } from "./demoStore.js";

type ArticleInput = Pick<Article, "title" | "content" | "category" | "tags">;
type Revision = ArticleInput & Pick<Article, "id" | "lastUpdated" | "createdDate"> & {
  version: number;
  status: "published" | "draft";
};
type Creation = { input: ArticleInput; draft: Revision };
const validateInput: (value: unknown) => ArticleInput = schema("ArticleInput");
export const publishedVersion: number = 1;

export function publishedArticles(store: DemoStore): Article[] {
  const retired: Set<string> = new Set(store.list<string>("retired"));
  return library.filter((article: Article): boolean => !retired.has(article.id));
}

function etag(article: Revision): string {
  return `"${article.id}-r${article.version}"`;
}

function draftResponse(draft: Revision): Response {
  return Response.json(draft, {
    status: 201,
    headers: { Location: `/api/v1/articles/${draft.id}?view=latest`, ETag: etag(draft) },
  });
}

export function createDraft(store: DemoStore, request: Request, body: unknown): Response {
  const key: string = idempotencyKey(request);
  const input: ArticleInput = validateInput(body);
  const previous: Creation | undefined = store.get<Creation>("createKey", key);
  if (previous) {
    if (!isDeepStrictEqual(previous.input, input)) throw new Problem(409, "Creation key already used for different content.");
    if (store.get("retired", previous.draft.id)) throw new Problem(404, "Article unavailable.");
    return draftResponse(previous.draft);
  }
  const today: string = utcDate(store.now);
  const draft: Revision = {
    ...input, id: "KB-" + crypto.randomUUID(), version: 1, status: "draft", createdDate: today, lastUpdated: today,
  };
  store.put("draft", draft.id, draft);
  store.put("createKey", key, { input, draft }, day);
  return draftResponse(draft);
}

export function articleRequest(
  store: DemoStore, request: Request, id: string, params: URLSearchParams, body: unknown,
): Response {
  const reading: boolean = request.method === "GET" || request.method === "HEAD";
  queryFields(params, reading ? ["view", "interactionId", "searchId"] : []);
  const view: string = params.get("view") ?? "published";
  const searchId: string | null = params.get("searchId");
  const interaction: string | null = params.get("interactionId");
  if (view !== "latest" && view !== "published") throw new Problem(422, "Unknown article view.");
  if (view === "latest" && (interaction !== null || searchId !== null)) {
    throw new Problem(422, "The latest view does not accept search or interaction context.");
  }
  if (interaction !== null) requireId(interaction);
  if (store.get("retired", id)) throw new Problem(404, "Article unavailable.");
  const source: Article | undefined = library.find((item: Article): boolean => item.id === id);
  const published: Revision | undefined = source && {
    id, title: source.title, category: source.category, tags: source.tags, content: source.content,
    createdDate: source.createdDate, lastUpdated: source.lastUpdated, version: publishedVersion, status: "published",
  };
  if (reading && view === "published") {
    if (!published || !source) throw new Problem(404, "Published article unavailable.");
    if (searchId !== null) {
      const search: SearchRecord | undefined = store.get<SearchRecord>("search", requireId(searchId));
      if (!search || store.now - search.lastPage > mappingLifetime || search.interactionId !== (interaction ?? undefined) ||
          !search.hits.slice(search.firstOffset, search.endOffset).some((hit: { id: string }): boolean => hit.id === id)) {
        throw new Problem(404, "Article unavailable for this search.");
      }
      store.put("delivery", searchId + ":" + id, published.version, mappingLifetime);
    }
    return Response.json({ ...published, viewCount: source.viewCount, hasFullTextIndex: source.hasFullTextIndex });
  }
  const latest: Revision | undefined = store.get<Revision>("draft", id) ?? published;
  if (!latest) throw new Problem(404, "Article unavailable.");
  if (reading) return Response.json(latest, { headers: { ETag: etag(latest) } });

  const match: string | null = request.headers.get("If-Match");
  if (match === null) throw new Problem(428, "Supply the latest revision ETag in If-Match.");
  if (!/^"[^"]+"$/.test(match)) throw new Problem(400, "Expected a single strong ETag.");
  if (match !== etag(latest)) throw new Problem(412, "A newer revision exists.");
  if (request.method === "DELETE") {
    store.put("retired", id, id);
    return new Response(null, { status: 204 });
  }
  const draft: Revision = {
    ...latest, ...validateInput(body), version: latest.version + 1, status: "draft", lastUpdated: utcDate(store.now),
  };
  store.put("draft", id, draft);
  return Response.json(draft, { headers: { ETag: etag(draft) } });
}
