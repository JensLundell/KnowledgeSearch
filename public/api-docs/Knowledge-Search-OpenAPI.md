# Part 3 · Knowledge Search API

**Jens Lundell**  |  Director, Engineering  |  API design

An agent searches for a refund policy, opens an article and marks it helpful. One `searchId` connects the submitted query to the results and both actions. Requesting suggestions and moving between pages do not increase the search count.

The [OpenAPI specification](Knowledge-Search-OpenAPI.json) covers the Part 2 React demo and the proposed production API. To explore both in Swagger UI, open `/api-docs/index.html` on the running Vite server.

## Local demo

The React app reads four static JSON files without authentication. The browser handles search, suggestions and article selection.

| Local request | What the browser does | Production equivalent |
| --- | --- | --- |
| GET `/api/pages/{pageId}.json` | Loads the visible sections and filters for `knowledge-search` at startup | GET `/pages/{pageId}` |
| GET `/api/list-of-values.json` | Populates category and tag choices independently of the search results | GET `/list-of-values` |
| GET `/api/articles.json` | Searches 9,832 entries across support, pet care, buying guides and product FAQs, suggests titles and displays the selected article from memory | GET `/suggestions`, POST `/search` and GET `/articles/{articleId}` |
| GET `/api/article-terms.json` | Loads the unique words from each indexed article for text searches and suggestions | The server indexes article content |

Every whitespace-separated term must match somewhere in the title, category, tags, stored content or indexed source text, ignoring case. A result with `matchedInSource: true` needs the original text for at least one term. The index supports unordered keywords and keeps no word positions. The browser saves the last five distinct searches. To test error recovery, append `?mockError=1` to the demo URL and select **Try again** after the first search fails.

## Proposed production API

Paths below are relative to `/api/v1`. The example host is `knowledge.example.com`. Clients should tolerate additional response fields within v1. Breaking changes require a new major path. The `version` on an article tracks its content revision independently.

| Method and path | Purpose | Success | Required permission | Requests/min per caller |
| --- | --- | --- | --- | ---: |
| GET `/pages/{pageId}` | Load the search page configuration | 200 | knowledge.read | 120 |
| GET `/list-of-values` | List categories and tags | 200 | knowledge.read | 120 |
| GET `/suggestions` | Suggest article titles | 200 | knowledge.read | 240 |
| POST `/search` | Search published articles | 200 | knowledge.read | 60 |
| GET `/articles/{articleId}` | Read an article | 200 | knowledge.read | 120 |
| POST `/articles` | Create a draft | 201 | articles.write | 30 |
| PUT `/articles/{articleId}` | Replace editable fields in a new draft | 200 | articles.write | 30 |
| DELETE `/articles/{articleId}` | Retire an article | 204 | articles.delete and articles.write | 10 |
| POST `/analytics/events` | Queue agent interactions | 202 | analytics.write | 60 |
| GET `/analytics/summary` | Read search and interaction metrics | 200 | analytics.read | 10 |

Page configuration, filter choices and article reads share the 120-request allowance. Reading `?view=latest` also requires `articles.write`.

### Authentication and tenant isolation

Send `Authorization: Bearer <access_token>` over HTTPS after enterprise sign-in. The gateway validates the OAuth 2.0 token’s signature, issuer, audience and expiry. The server derives the tenant and caller from verified claims and membership. It sets the tenant context on each borrowed Oracle connection and clears it before reuse.

Agents have `knowledge.read` and `analytics.write`. Authors also have `articles.write`. Managers can receive `articles.delete` in addition to author permissions. Analysts use `analytics.read` within their reporting scope.

For a customer interaction, send `interactionId`. The server verifies the agent’s access before resolving the customer in the CRM. Omit it for general research. The server rejects identity overrides and applies tenant, field and entitlement rules before ranking results, generating previews, counting matches or returning cached data. It rechecks access on retries and subsequent pages.

## Search and retrieval

### Load the page and filter choices

`GET /pages/knowledge-search` returns the sections and controls to show.

```json
{
  "id": "knowledge-search",
  "title": "Knowledge Article Search",
  "description": "Find support articles, policies, and troubleshooting guides.",
  "sections": [
    "header",
    "heading",
    "searchBar",
    "searchOptions",
    "recentSearches"
  ],
  "filters": [
    "category",
    "dateRange",
    "tags",
    "sort"
  ]
}
```

When `searchOptions` is visible, `filters` determines which controls appear. If category or tags are enabled, `GET /list-of-values` supplies the authorized choices. These lists stay independent of the current query. The `availableTags` in a search response list the first 100 distinct tags alphabetically across all matching articles.

### Suggest titles

After two trimmed characters, debounce input and cancel stale requests. `GET /suggestions?query=refu&limit=5` returns up to five authorized, published titles ranked by relevance. The query accepts 2–100 characters. The optional `limit` accepts 1–5 and defaults to 5. Pass `interactionId` when appropriate.

```json
[
  "Process a refund for a completed order",
  "Start a return for a delivered order"
]
```

A match can come from the title, category, tags or body. No matches return `200 OK` with `[]`. Suggestions do not create search history or analytics submissions.

### Submit a search

Use POST to keep search terms and interaction references out of the URL. Oracle Text and vector similarity identify relevant published articles. Verified entitlements determine eligibility, and product context influences ranking. Each article appears at most once, with its best matching passage as a preview.

```http
POST /api/v1/search HTTP/1.1
Host: knowledge.example.com
Authorization: Bearer <access_token>
Content-Type: application/json
Idempotency-Key: da1775fa-83d1-4163-bac8-a9d52a8e8483

{
  "query": "refund",
  "interactionId": "INT-4821",
  "options": {
    "category": "Billing",
    "tags": [
      "Payments",
      "Refunds"
    ],
    "from": "2026-11-01",
    "to": "2026-11-30",
    "sort": "relevance"
  },
  "pageSize": 10
}
```

**200 OK** · The result identifies the revision behind the preview. The score ranges from 0 to 100.

```json
{
  "searchId": "srch_8b63",
  "articles": [
    {
      "id": "KB-1086",
      "version": 3,
      "title": "Process a refund for a completed order",
      "category": "Billing",
      "tags": [
        "Refunds",
        "Payments"
      ],
      "preview": "Check whether an order is eligible for a refund, issue the refund to the original payment method, and explain the expected processing time.",
      "relevanceScore": 99,
      "createdDate": "2026-04-22",
      "lastUpdated": "2026-11-21",
      "viewCount": 1976
    }
  ],
  "availableTags": [
    "Payments",
    "Refunds"
  ],
  "total": 1,
  "nextCursor": null
}
```

| Request field | Behavior |
| --- | --- |
| `query` | Required, up to 500 characters. Use `""` to browse. Browsing defaults to each article’s base relevance score. |
| `options.category` | Match the exact category. Omit for all categories. |
| `options.tags` | Match every selected tag after trimming and ignoring case. Supply up to 20 distinct tags. An empty array applies no tag filter. |
| `options.from` and `options.to` | Inclusive UTC dates on `lastUpdated`. The API accepts either bound. The UI sends both only after the agent completes the range. `dateRange` controls visibility only. |
| `options.sort` | `relevance` (default), `date` or `popularity` sorts by descending score, last update or view count respectively. Ascending article ID breaks ties. |
| `page` | Optional one-based page number for direct navigation. Repeat the query and filters with a new key. Each numbered request creates its own snapshot. |
| `pageSize` | 1–50 hits per page, default 10. `total` counts distinct authorized articles before paging. |

### Retrieve the next page

For a result with more pages, send only the previous `nextCursor` as `cursor` in a new `POST /search` with a fresh `Idempotency-Key`.

```json
{
  "cursor": "eyJzIjoiOGI2MyIsInAiOjJ9.a9vGz"
}
```

Cursor pages share the original `searchId` and five-minute snapshot. The cursor binds the caller, tenant, interaction, search options and last sort position to that snapshot. The server rechecks publication and access on every page. Restart on `410` if the snapshot expires, a result revision changes or access changes.

Stop at `nextCursor: null`. A search with no matches succeeds with `200 OK`, `articles: []`, `availableTags: []` and `total: 0`.

### Read the selected article

`GET /articles/KB-1086?interactionId=INT-4821&searchId=srch_8b63` returns the current authorized, published revision. If the article changed after the search, report the revision actually displayed. A prefetch alone never counts as an open.

```json
{
  "id": "KB-1086",
  "version": 3,
  "status": "published",
  "title": "Process a refund for a completed order",
  "category": "Billing",
  "tags": [
    "Refunds",
    "Payments"
  ],
  "content": "Check whether an order is eligible for a refund, issue the refund to the original payment method, and explain the expected processing time.\n\nOpen the order and verify the purchase date, payment status, and return eligibility. Select the items and quantities to refund and review the amount before submitting.\n\nSend the customer a confirmation with the refunded amount. Let them know their bank may take five to ten business days to post the credit.",
  "createdDate": "2026-04-22",
  "lastUpdated": "2026-11-21",
  "viewCount": 1976
}
```

## Article lifecycle

The existing knowledge management system owns authoring, approval and publication. The API delegates writes to it. Drafts are visible to authorized authors. A new draft leaves the published version available to agents until approval. Retirement removes access immediately, including when an index or cache refresh is pending.

| Operation | Example request | Result |
|---|---|---|
| Create | `POST /articles` with `Idempotency-Key` and the editable fields below | 201, draft version 1 and `Location: /api/v1/articles/KB-1201?view=latest` |
| Read for editing | `GET /articles/KB-1086?view=latest` | 200, latest revision and `ETag: "KB-1086-r3"` |
| Update | `PUT /articles/KB-1086` with `If-Match: "KB-1086-r3"` and all four editable fields | 200, draft version 4. Version 3 stays published. |
| Retire | `DELETE /articles/KB-1086` with the latest `If-Match` value | 204, empty body. Subsequent reads return 404. |

**Example create request body**

```json
{
  "title": "Check the status of a refund",
  "content": "Open the order, select Payment history and locate the refund reference.",
  "category": "Billing",
  "tags": [
    "Payments",
    "Refunds"
  ]
}
```

Both POST and PUT require `title`, `category`, `tags` and plain-text `content`. The knowledge management system assigns ownership, ID and revision metadata. Publication triggers index maintenance.

Use the strong `ETag` from `view=latest` for edits and retirement. This view omits changing counters and rejects `interactionId` or `searchId` with `422`. If a write times out, read the latest revision before trying again. A workflow lock returns `409`.

## Search analytics and agent interactions

The server records one search for each successful first page with nonblank text, including zero matches. It captures sanitized terms, filters, sort order, result count and latency. For each page it records article IDs, revisions, scores and ranks under the same `searchId`. Stable event IDs prevent retries from increasing totals. The server retries failed analytics submissions separately so agents can continue searching.

### Record actions

Send `POST /analytics/events` after an action succeeds. Report `article_opened` after display, `article_copied` after a successful copy, and `helpful` or `unhelpful` only for explicit feedback. Here, the agent opened the refund article and marked it helpful.

```json
{
  "events": [
    {
      "eventId": "240be497-5bdf-4a63-a347-552fbd2cd187",
      "type": "article_opened",
      "occurredAt": "2026-12-14T16:03:11Z",
      "searchId": "srch_8b63",
      "articleId": "KB-1086",
      "version": 3
    },
    {
      "eventId": "96f61ae0-450a-40bb-9201-79b9f20f824b",
      "type": "helpful",
      "occurredAt": "2026-12-14T16:04:28Z",
      "searchId": "srch_8b63",
      "articleId": "KB-1086",
      "version": 3
    }
  ]
}
```

**202 Accepted** · Oracle TxEventQ has committed the batch. Reports may take a little longer to reflect these events.

```json
{
  "batchId": "batch_8dc1",
  "accepted": 2
}
```

- Send 1–100 events per batch. Give each action a distinct UUID and reuse it on retries. Omit tenant IDs, agent IDs and customer data.
- The server verifies the caller’s search, the returned article and the revision delivered. It accepts actions for up to 24 hours after the last page, allows five minutes of clock skew and retains the search mapping for 25 hours. A single invalid event rejects the batch.
- Workers dequeue messages and write to the analytics schema in one Oracle transaction. A unique `(tenantId, eventId)` key prevents double counting. Workers reconcile out-of-order actions by `searchId`, quarantine repeated failures and monitor queue lag.

### Report on searches

`GET /analytics/summary?from=2026-12-01&to=2026-12-07` aggregates activity across the analyst’s authorized reporting scope. The dates cover up to 31 inclusive UTC days, based on when the agent submitted the search. Later actions on any page count toward that original date. The report includes processed events through `asOf` and returns zero counts for an empty period.

```json
{
  "from": "2026-12-01",
  "to": "2026-12-07",
  "asOf": "2026-12-14T16:05:00Z",
  "searches": 12500,
  "zeroResultSearches": 625,
  "searchesWithOpen": 9250,
  "articleOpens": 11750,
  "helpful": 950,
  "unhelpful": 50,
  "articleCopies": 3820
}
```

Here, 5% of searches returned no matches and 74% led to at least one open. Opening three articles from one search adds three to `articleOpens` and one to `searchesWithOpen`.

To report on one agent, use `GET /analytics/summary?from=2026-12-01&to=2026-12-07&agentId=agent_42`. Only this response includes `agentId`. The filter narrows the analyst’s scope. An unknown or inaccessible agent returns `404`.

```json
{
  "from": "2026-12-01",
  "to": "2026-12-07",
  "asOf": "2026-12-14T16:05:00Z",
  "searches": 86,
  "zeroResultSearches": 3,
  "searchesWithOpen": 74,
  "articleOpens": 90,
  "helpful": 8,
  "unhelpful": 1,
  "agentId": "agent_42",
  "articleCopies": 32
}
```

## Errors, limits and retries

Send UTF-8 JSON and omit unknown request fields. Request bodies are limited to 16 KiB for search, 256 KiB for event batches and 1 MiB for article writes. Suppress raw search bodies and suggestion URLs in logs. Agent-specific responses use `Cache-Control: no-store`.

Use a fresh `Idempotency-Key` UUID for each search page and article creation. Preserve it on transport retries. The server checks access again and reuses the original result for identical requests within the same tenant, caller and operation. Keys expire with the five-minute search snapshot or after 24 hours for creation. Concurrent requests or changed payloads under the same key return `409`.

The gateway applies the caller limits above and shared tenant quotas. Burst capacity is one quarter of the per-minute rate, rounded up. The [OpenAPI specification](Knowledge-Search-OpenAPI.json) lists the proposed tenant rates for load testing.

| HTTP status | Client action |
| --- | --- |
| 400 / 413 / 415 / 422 | Correct malformed input or a missing idempotency key, reduce body size, send JSON or correct invalid field values, respectively. |
| 401 / 403 / 404 | Refresh authentication, check operation permissions or handle an unavailable resource. Missing and inaccessible resources both return 404. |
| 409 / 410 | Resolve an idempotency or workflow conflict. For 410, discard the cursor and restart with a fresh key. |
| 412 / 428 | Reconcile a stale revision or supply the missing `If-Match` header using the latest author view. |
| 429 / 503 | Wait at least `Retry-After` seconds, then use bounded exponential backoff with jitter. Preserve event IDs and idempotency keys. |
| 500 | Retain the request ID for support. Verify the outcome of a write before repeating it. |

An inverted date range returns `422` with `Content-Type: application/problem+json`. Match `requestId` to the `X-Request-Id` response header for troubleshooting.

```json
{
  "type": "https://knowledge.example.com/problems/validation-error",
  "title": "Invalid input",
  "status": 422,
  "code": "VALIDATION_ERROR",
  "detail": "The start date must be on or before the end date.",
  "requestId": "req_82df15",
  "field": "/options/from"
}
```

**Standards** · [OpenAPI 3.0.3](https://spec.openapis.org/oas/v3.0.3) · [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110) · [Bearer tokens](https://www.rfc-editor.org/rfc/rfc6750) · [Problem Details](https://www.rfc-editor.org/rfc/rfc9457)
