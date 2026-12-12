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
- Filter by category and choose an inclusive date range from the Last updated calendar. Sort by relevance, newest first, or most viewed.
- Under Tags, choose a suggestion or type a tag and press Enter. Results must match every selected tag.
- Open an article title to read the full article in the right pane. Drag the divider to resize it. On narrow screens the article appears below the results. The last five distinct searches are saved in your browser.
- Add `?mockError=1` to the local URL to make the first search request fail. Select **Try again** to recover.

The app fetches ten sample articles from `GET /api/articles.json`. Edit `public/api/articles.json` to change the mock data. The browser handles search, ranking, filters, and simulated latency.

## Configure a search page

The app fetches `GET /api/pages/knowledge-search.json` on startup. Edit the mock response in `public/api/pages/knowledge-search.json` and reload to preview changes.

- `title` and `description` set the page heading copy.
- `sections` lists visible sections. Supported IDs are `header`, `heading`, `searchBar`, `searchOptions`, and `recentSearches`.
- `filters` lists controls to show in Search options. Supported IDs are `category`, `dateRange`, `tags`, and `sort`.

To configure a second page, add another JSON file in `public/api/pages/` with an `id` that matches its filename. Pass that ID as the `pageId` prop to `App`.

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
