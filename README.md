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

- Type `reset` and pause to see debounced suggestions. Select one, or press Search to submit your own query.
- Use the icon beside Search options to collapse or expand the filters. Filter by category and choose an inclusive date range from the Last updated calendar. Sort by relevance, newest first, or most viewed.
- Under Tags, choose a suggestion or type a tag and press Enter. Results must match every selected tag.
- Open an article title to read the full article in the right pane. Drag the divider to resize it. On narrow screens the article appears below the results. The last five distinct searches are saved in your browser.
- Add `?mockError=1` to the local URL to make the first search request fail. Select **Try again** to recover.

The app fetches ten sample articles from `GET /api/articles.json`. Edit `public/api/articles.json` to change the mock data. The browser handles search, ranking, filters, and simulated latency.

The category and tag choices come from `GET /api/list-of-values.json`. Edit `public/api/list-of-values.json` to change the choices.

## Configure a search page

The app fetches `GET /api/pages/knowledge-search.json` on startup. Edit the mock response in `public/api/pages/knowledge-search.json` and reload to preview changes.

- `title` and `description` set the page heading copy.
- `sections` lists visible sections. Supported IDs are `header`, `heading`, `searchBar`, `searchOptions`, and `recentSearches`.
- `filters` lists controls to show in Search options. Supported IDs are `category`, `dateRange`, `tags`, and `sort`.

To configure a second page, add another JSON file in `public/api/pages/` with an `id` that matches its filename. Pass that ID as the `pageId` prop to `App`.

## API documentation

Open `/api-docs/index.html` on the Vite server to view Swagger UI or [download the OpenAPI JSON](public/api-docs/Knowledge-Search-OpenAPI.json). Swagger UI loads from a CDN.

**Local demo** documents the three JSON files the app fetches. The other operations describe the proposed production API under `/api/v1`.

| UI operation | Local demo | Proposed production API |
| --- | --- | --- |
| Page configuration | `GET /api/pages/{pageId}.json` | `GET /pages/{pageId}` |
| Category and tag choices | `GET /api/list-of-values.json` | `GET /list-of-values` |
| Search | Filter and rank `GET /api/articles.json` in the browser | `POST /search` returns a page of previews and scores |
| Suggestions | Rank titles from the same article file | `GET /suggestions` returns up to five titles |
| Article details | Read the selected article’s content from memory | `GET /articles/{articleId}` returns the full article |

For a production search, omit blank categories and incomplete date ranges. Send a completed range as `from` and `to`. The `dateRange` key controls filter visibility only.

## Verify

### Windows (PowerShell)

```powershell
npx.cmd corepack@latest yarn lint
npx.cmd corepack@latest yarn build
```

### macOS (Terminal)

```bash
npx corepack@latest yarn lint
npx corepack@latest yarn build
```

ESLint requires explicit types on variables, function parameters, and return values. The VS Code ESLint extension shows those errors while editing. The build runs the same lint check before TypeScript and Vite, then writes the production files to `dist`.
