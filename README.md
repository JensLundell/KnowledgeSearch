# Knowledge Article Search

A React and TypeScript search interface using Mantine and local mock articles.

## Run locally

Install [Node.js 26 LTS](https://nodejs.org/en/download), then open the project folder in VS Code. Run the commands for your operating system in the terminal from the folder containing `package.json`.

### Windows (PowerShell)

```powershell
npx.cmd corepack@latest yarn install
npx.cmd corepack@latest yarn dev
```

### macOS (Terminal)

```bash
npx corepack@latest yarn install
npx corepack@latest yarn dev
```

Open the **Local** URL printed by Vite. Press **Ctrl+C** in the terminal to stop the server. To restart it, run the `yarn dev` command for your operating system again.

## Try the search

- Type `delivery` and pause to see debounced suggestions. Select one, or press Search to submit your own query.
- Use the icon beside Search options to collapse or expand the filters. Filter by category and choose an inclusive date range from the Last updated calendar. Sort by relevance, newest first, or most viewed.
- Under Tags, choose a suggestion or type a tag and press Enter. Results must match every selected tag.
- Open an article title to read the full article in the right pane. Drag the divider to resize it. On narrow screens the article appears below the results. The last five distinct searches are saved in your browser.
- Results appear after submitting a search term or applying a category, tag or complete date range. Clearing the last criterion returns to the initial prompt. Sorting alone does not start a search.
- Add `?mockError=1` to the local URL to make the first search request fail. Select **Try again** to recover.

Local mode loads 102 entries across 11 categories from `GET /api/articles.json`. Each entry keeps the ID, title, and category from `Support-Library-Full.json`. The summary forms the first paragraph of `content` for the search preview. The detail pane also displays the full article and preserves line breaks in instructions. The topic tags, dates, view counts, and relevance scores are mock data for filtering and sorting. Edit `public/api/articles.json` to change the mock data. The browser handles search, ranking, filters, and simulated latency.

By default, the category and tag choices come from `GET /api/list-of-values.json`. Edit `public/api/list-of-values.json` to change the choices.

The app's `listOfValuesService` shares these choices across components in the same tab for five minutes. The next lookup after expiration fetches fresh values. Reloading the page clears the in-memory cache. To change the duration, set `VITE_LIST_OF_VALUES_CACHE_SECONDS=300` in `.env.local` and restart Vite or rebuild for production. Set it to `0` to disable caching.

## Run the demo API locally

Run `npm.cmd run dev:api` on Windows or `npm run dev:api` on macOS. The first run downloads the pinned CLI tools. No Vercel login is necessary. Use [the page configuration](http://127.0.0.1:4381/api/v1/pages/knowledge-search) or [suggestions for refund](http://127.0.0.1:4381/api/v1/suggestions?query=refund) to check the server. Open [the app in backend mode](http://127.0.0.1:4381/?apiMode=backend) to search through the API. The normal `npm run dev` command starts only Vite.

All paths below are relative to `http://127.0.0.1:4381/api/v1`. See [the API reference](public/api-docs/Knowledge-Search-OpenAPI.md) for request and response examples.

| Method | Path | Demo behavior |
| --- | --- | --- |
| GET | `/pages/knowledge-search`, `/list-of-values` | Read the existing page configuration and filter choices. |
| GET | `/suggestions?query=refund&limit=3` | Return ranked titles without recording a search. |
| POST | `/search` | Submit a query with optional filters, sort and page size. Continue with just `cursor` and a new key. |
| GET | `/articles/{articleId}` | Read published content. Supply the original `searchId` and any `interactionId` when opening a result. |
| POST | `/articles` | Create a draft. Follow the returned `Location` to read it. |
| PUT, DELETE | `/articles/{articleId}` | Save a draft or retire an article using `If-Match` with the ETag from `GET ?view=latest`. |
| POST | `/analytics/events` | Submit a batch of actions for delivered revisions. Repeated event IDs count once. |
| GET | `/analytics/summary?from=YYYY-MM-DD&to=YYYY-MM-DD` | Report this session's searches and actions over at most 31 inclusive UTC days. The demo agent is `agent_42`. |

### Try a search in PowerShell

Keep the same cookie session across requests. Search and article creation require a fresh UUID in `Idempotency-Key` for each operation. Reuse the key only when retrying the same request.

```powershell
$api = 'http://127.0.0.1:4381/api/v1'
$key = @{ 'Idempotency-Key' = [guid]::NewGuid().ToString() }
$body = @{ query = 'refund'; pageSize = 2 } | ConvertTo-Json
# Windows PowerShell 5.1 otherwise sends an Expect header the local CLI rejects.
if ($PSVersionTable.PSEdition -eq 'Desktop') {
  [System.Net.ServicePointManager]::FindServicePoint([uri]$api).Expect100Continue = $false
}
$result = Invoke-RestMethod "$api/search" -Method Post -ContentType 'application/json' -Headers $key -Body $body -SessionVariable demo
$result.articles
Invoke-RestMethod "$api/articles/$($result.articles[0].id)?searchId=$($result.searchId)" -WebSession $demo
```

### Demo limits

Use sample data only. The API uses the public JSON library and shared keyword ranking. It does not authenticate callers, verify CRM access, enforce production quotas or implement the proposed Oracle services. It uses an anonymous `kb_demo` cookie to isolate temporary edits, cursors, retries and analytics. Drafts never publish, and retirement affects only that session.

The server stores demo state in a temporary SQLite file on the current machine or Vercel instance. Another instance or a cold start can lose that state. Search snapshots expire after five minutes. Events are processed synchronously. A production deployment needs shared durable storage, authorization and the other controls described in the API proposal.

## Configure a search page

By default, the app fetches `GET /api/pages/knowledge-search.json` on startup. Edit the mock response in `public/api/pages/knowledge-search.json` and reload to preview changes.

- `title` and `description` set the page heading copy.
- `sections` lists visible sections. Supported IDs are `header`, `heading`, `searchBar`, `searchOptions`, and `recentSearches`.
- `filters` lists controls to show in Search options. Supported IDs are `category`, `dateRange`, `tags`, and `sort`.

To configure a second page, add another JSON file in `public/api/pages/` with an `id` that matches its filename. Pass that ID as the `pageId` prop to `App`.

## Switch mock data sources

Append `?apiMode=` and a mode name to the app URL. The app reads the parameter when it loads. Remove it to restore the configured default. Unknown values are ignored.

| Mode | Local demo link (`npm run dev:api`) | Search behavior |
| --- | --- | --- |
| Local JSON | [`?apiMode=local`](http://127.0.0.1:4381/?apiMode=local) | The browser searches the bundled article library. |
| Vercel demo API | [`?apiMode=backend`](http://127.0.0.1:4381/?apiMode=backend) | The server ranks and filters the same library. The app follows result cursors and requests full text when you open an article. |
| Swagger Studio | [`?apiMode=remote-mock`](http://127.0.0.1:4381/?apiMode=remote-mock) | The browser searches the articles returned by Swagger, which can differ from local data. Requires `VITE_API_BASE_URL`. |

The same parameters work on a Vercel deployment that includes the demo API. The URL selects a mode only. It cannot supply the server address.

To change the default, set `VITE_API_MODE` in `.env.local` and restart Vite, or set it before building on Vercel. The default is `local`. Set the public Swagger URL at build time to enable the hosted option. Keep credentials out of browser configuration.

```dotenv
VITE_API_MODE=local
VITE_API_BASE_URL=https://virtserver.swaggerhub.com/self-877-201/knowledge-search-api/1.0.0
```

| Data | local (app base) | remote-mock (`VITE_API_BASE_URL`) | backend (same origin) |
| --- | --- | --- | --- |
| Page settings | `/api/pages/{pageId}.json` | `/pages/{pageId}` | `/api/v1/pages/{pageId}` |
| Categories and tags | `/api/list-of-values.json` | `/list-of-values` | `/api/v1/list-of-values` |
| Search and suggestions | `/api/articles.json` | `/api/articles.json` | `POST /api/v1/search`, `GET /api/v1/suggestions` |
| Full article | Included in JSON | Included in JSON | `GET /api/v1/articles/{id}?searchId=…` |

## API documentation

Open `/api-docs/index.html` on the Vite server to view Swagger UI or [download the OpenAPI JSON](public/api-docs/Knowledge-Search-OpenAPI.json). Swagger UI loads from a CDN.

**Local demo** documents the three JSON files used in local mode. Backend mode uses the demo implementation of the proposed `/api/v1` read and search operations.

| UI operation | Local demo | Proposed production API |
| --- | --- | --- |
| Page configuration | `GET /api/pages/{pageId}.json` | `GET /pages/{pageId}` |
| Category and tag choices | `GET /api/list-of-values.json` | `GET /list-of-values` |
| Search | Filter and rank `GET /api/articles.json` in the browser | `POST /search` returns a page of previews and scores |
| Suggestions | Rank titles from the same article file | `GET /suggestions` returns up to five titles |
| Article details | Read the selected article’s content from memory | `GET /articles/{articleId}` returns the full article |

For a production search, omit blank categories and incomplete date ranges. Send a completed range as `from` and `to`. The `dateRange` key controls filter visibility only.

## Views and view models

Each stateful search view has a custom hook beside it. The hook returns a typed view model with state and actions. The React component renders Mantine controls and handles browser interactions such as focus and splitter resizing.

| Hook | Responsibilities |
| --- | --- |
| `useConfiguredSearchPage` | Load page configuration, retry errors and apply visibility overrides |
| `useArticleContent` | Display inline text or load the selected preview, cancel stale requests and support retry |
| `useKnowledgeSearch` | Submit searches, cancel obsolete requests, apply visible filters, track history and select articles |
| `useSearchFilters` | Load category and tag choices, update filters, reset values and toggle the panel |
| `useSearchBar` | Debounce suggestions, discard obsolete responses and submit the input |

Use `renderHook` to test these behaviors without rendering the page. See [useKnowledgeSearch.test.tsx](src/components/search/useKnowledgeSearch.test.tsx) for an example with injected services.

## Services and unit tests

`src/main.tsx` calls `createServices()` once and passes the result to `ServiceProvider`. Components use `useServices()` to access the services from the nearest provider. The interfaces live in `src/services/interfaces` and the factory selects the article implementation and the page and filter endpoints in `src/services/implementations`.

Call `createServices()` once per test to isolate caches and simulated errors. Override only the dependency you need, for example when rendering `SearchFilters` with a fixed category list.

```tsx
const services: IServices = createServices({
  listOfValuesService: {
    getSearchValues: async (): Promise<SearchFilterValues> => ({
      categories: ["Billing"],
      tags: ["Refunds"],
    }),
  },
});
```

Pass the result through `<ServiceProvider services={services}>` around the component. See [SearchFilters.test.tsx](src/components/search/SearchFilters.test.tsx) for a complete example using React Testing Library and jsdom.

## Running tests and viewing coverage

Browser-side unit tests live beside the services and components they exercise. The [API tests](server/knowledge.test.ts) use an isolated temporary database. They use mocked responses and services, so they run offline. Fake timers cover debounced suggestions, simulated search latency and cache expiration.

Run `npm.cmd test` on Windows or `npm test` on macOS for a single test run. Use `npm.cmd run test:coverage` or `npm run test:coverage` to generate the coverage summary. Open `coverage/index.html` in a browser to inspect individual files. Git ignores the generated report.

## Browser tests with Playwright

The 15 tests in [e2e](e2e) cover the initial prompt, ranking, multi-term search, keyboard suggestions, empty results, history, filters, sorting, the article splitter, focus, phone layout, page configuration and retry. The [page object](e2e/pages/knowledgeSearchPage.ts) shares locators and actions across tests.

After installing project dependencies, install Chromium once per machine and again when Playwright updates its browser version. Use the following commands from the project root.

| Task | Windows PowerShell | macOS Terminal |
| --- | --- | --- |
| Install Chromium | `npx.cmd playwright install chromium` | `npx playwright install chromium` |
| Run all browser tests | `npm.cmd run test:e2e` | `npm run test:e2e` |
| Run just recent searches | `npm.cmd run test:e2e -- recentSearches` | `npm run test:e2e -- recentSearches` |
| Generate scenarios for VS Code | `npm.cmd run bdd:generate` | `npm run bdd:generate` |
| Watch the browser | `npm.cmd run test:e2e -- --headed` | `npm run test:e2e -- --headed` |
| Use interactive mode | `npm.cmd run test:e2e -- --ui` | `npm run test:e2e -- --ui` |
| Open the latest report | `npx.cmd playwright show-report` | `npx playwright show-report` |

### Browser scenarios in Gherkin

All browser tests are plain-English scenarios in [search](e2e/features/search.feature), [filters](e2e/features/filters.feature), [articles](e2e/features/article.feature), [page setup and recovery](e2e/features/page.feature) and [recent searches](e2e/features/recentSearches.feature). The [step definitions](e2e/steps) connect each sentence to Playwright. The [fixture](e2e/fixtures.ts) provides a fresh page object per scenario. Reuse existing steps across features when adding scenarios.

`npm run test:e2e` regenerates the scenarios automatically. For VS Code, run `npm run bdd:generate` after checkout and after editing feature files or step definitions. Open **Testing**, enable the **bdd** project in the Playwright extension, then run or debug any scenario. Edit the feature and step files directly. Playwright-BDD overwrites the generated files in `.features-gen/`.

Playwright starts its own Vite server on `127.0.0.1:4174` and sets `VITE_API_MODE=local` for that process. Leave the port free. Your regular dev server can stay open. Each test uses a fresh browser context. The HTML report includes screenshots and traces for failures. Git ignores these artifacts.

### Additional coverage to consider

- Test pointer dragging and resizing across the mobile breakpoint with an article open.
- Delay an earlier search response and confirm it cannot replace newer results.
- Simulate failed category and tag lookups and retry with existing selections.
- Check keyboard navigation, accessible names and color contrast with an accessibility scanner.
- Run the same flows in Firefox and WebKit, and test the hosted mock separately when available.

## Verify

### Windows (PowerShell)

```powershell
npx.cmd corepack@latest yarn lint
npx.cmd corepack@latest yarn test
npx.cmd corepack@latest yarn build
```

### macOS (Terminal)

```bash
npx corepack@latest yarn lint
npx corepack@latest yarn test
npx corepack@latest yarn build
```

ESLint requires explicit types on variables, function parameters, and return values. The VS Code ESLint extension shows those errors while editing. The build lints and type-checks the app and browser tests. It runs the unit and component tests with coverage. Run Playwright separately with `npm run test:e2e`. Vite writes production files to `dist` only if those checks pass.

## Production Readiness & Future Enhancements

- **Localization and branding** — Support multiple languages, right-to-left layouts, custom branding, and light and dark modes.
- **Article organization** — Support rich text article content, hierarchical categories, multiple categories per article, and configurable custom fields.
- **Search and navigation** — Let users select multiple categories in a search and open an article directly by ID or deep link.
- **Test Automation Expansion** — Add many more unit and automation tests. Add PSR, accessibility, and memory leak tests. Make sure all tests run continously in CI/CD.
- **Production readiness** — server-side search, sorting, and pagination, along with authentication, role-based access, and monitoring.
