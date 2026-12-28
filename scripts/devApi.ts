/* Start the local Vercel CLI with Node's private .env.local settings inherited by its functions. */

import "./prepareModel.ts";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";

const runner: string | undefined = process.env.npm_execpath;
if (!runner) throw new Error("Start the API with npm run dev:api.");

const cli: SpawnSyncReturns<Buffer> = spawnSync(process.execPath, [runner, "run", "dev:vercel"], {
  stdio: "inherit",
});
if (cli.error) throw cli.error;
process.exitCode = cli.status ?? 1;
