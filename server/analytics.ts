/* Validates interaction batches atomically and attributes unique events to the original search date. */

import { isDeepStrictEqual } from "node:util";
import type { SearchRecord } from "./search.js";
import { day, minute, mappingLifetime, type DemoStore } from "./demoStore.js";
import { checkDates, Problem, queryFields, schema, utcDate } from "./http.js";

type Interaction = {
  eventId: string;
  type: "article_opened" | "article_copied" | "helpful" | "unhelpful";
  occurredAt: string;
  searchId: string;
  articleId: string;
  version: number;
};
type Batch = { events: Interaction[] };
const validateBatch: (value: unknown) => Batch = schema("EventBatch");
const clockSkew: number = 5 * minute;
const maxDays: number = 31;
const demoAgent: string = "agent_42";

export function recordEvents(store: DemoStore, data: unknown): Response {
  const { events }: Batch = validateBatch(data);
  for (const event of events) {
    const record: SearchRecord | undefined = store.get<SearchRecord>("search", event.searchId);
    const version: number | undefined = store.get<number>("delivery", event.searchId + ":" + event.articleId);
    if (!record || store.now - record.lastPage > mappingLifetime || version !== event.version) {
      throw new Problem(404, "The search or delivered article revision is unavailable.");
    }
    const occurred: number = Date.parse(event.occurredAt);
    if (occurred < record.submitted - clockSkew || occurred > store.now + clockSkew ||
        occurred > record.lastPage + day + clockSkew || store.now > record.lastPage + day + clockSkew) {
      throw new Problem(422, "Event outside the allowed time window.");
    }
    const key: string = event.eventId.toLowerCase();
    const prior: Interaction | undefined = store.get<Interaction>("event", key);
    if (prior && !isDeepStrictEqual(prior, event)) throw new Problem(422, "Event ID already used for a different action.");
    if (!prior) store.put("event", key, event);
  }
  return Response.json({ batchId: "batch_" + crypto.randomUUID(), accepted: events.length }, { status: 202 });
}

function dateParameter(params: URLSearchParams, name: string): string {
  const value: string = params.get(name) ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || utcDate(Date.parse(value)) !== value) {
    throw new Problem(422, "Provide an ISO date.", "/" + name);
  }
  return value;
}

export function summary(store: DemoStore, params: URLSearchParams): Response {
  queryFields(params, ["from", "to", "agentId"]);
  const from: string = dateParameter(params, "from");
  const to: string = dateParameter(params, "to");
  checkDates(from, to);
  if (Date.parse(to) - Date.parse(from) >= maxDays * day) throw new Problem(422, "Specify at most 31 days.");
  const agentId: string | undefined = params.get("agentId") ?? undefined;
  if (agentId !== undefined && agentId !== demoAgent) throw new Problem(404, "Unknown demo agent.");
  const searches: SearchRecord[] = store.list<SearchRecord>("search").filter((record: SearchRecord): boolean => {
    const date: string = utcDate(record.submitted);
    return record.hasText && date >= from && date <= to;
  });
  const ids: Set<string> = new Set(searches.map((record: SearchRecord): string => record.id));
  const events: Interaction[] = store.list<Interaction>("event").filter((event: Interaction): boolean => ids.has(event.searchId));
  const count: (type: Interaction["type"]) => number = (type: Interaction["type"]): number =>
    events.filter((event: Interaction): boolean => event.type === type).length;
  const opens: Interaction[] = events.filter((event: Interaction): boolean => event.type === "article_opened");
  return Response.json({
    from, to, agentId, asOf: new Date(store.now).toISOString(), searches: searches.length,
    zeroResultSearches: searches.filter((record: SearchRecord): boolean => !record.hits.length).length,
    searchesWithOpen: new Set(opens.map((event: Interaction): string => event.searchId)).size,
    articleOpens: opens.length, articleCopies: count("article_copied"), helpful: count("helpful"), unhelpful: count("unhelpful"),
  });
}
