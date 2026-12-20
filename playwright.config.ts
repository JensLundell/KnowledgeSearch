/* Runs browser tests against a dedicated Vite server backed by local mock data. */

import { defineConfig, type PlaywrightTestConfig } from "@playwright/test";
import { defineBddProject } from "playwright-bdd";

const testPort: number = 4174;
const baseURL: string = `http://127.0.0.1:${testPort}`;

const config: PlaywrightTestConfig = defineConfig({
  projects: [
    defineBddProject({
      name: "bdd",
      features: "e2e/features/**/*.feature",
      steps: ["e2e/fixtures.ts", "e2e/steps/**/*.steps.ts"],
    }),
  ],
  workers: 2,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    browserName: "chromium",
    locale: "en-US",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: `npm run dev -- --host 127.0.0.1 --port ${testPort} --strictPort`,
    url: baseURL,
    env: { VITE_API_MODE: "local" },
    reuseExistingServer: false,
  },
});

export default config;
