/* Cache a pinned MiniLM export for the PostgreSQL seed and the Vercel function. */

import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const revision: string = "beeb2e4b69e95f188a15cc2e90d09fd035dac229";
const base: string = `https://huggingface.co/Xenova/all-MiniLM-L12-v2/resolve/${revision}/`;
const modelDigest: string = "f51725bc66b2bf5335cacb5c005763b57bcd741172372795819741cd945a9dd9";
const directory: string = "server/models";
const downloadTimeoutMs: number = 90_000;

async function prepareAsset(file: string, digest?: string): Promise<void> {
  const path: string = join(directory, file);
  const cached: Buffer | undefined = await readFile(path).catch((): undefined => undefined);
  const valid: (data: Buffer) => boolean = (data: Buffer): boolean =>
    digest ? createHash("sha256").update(data).digest("hex") === digest : Boolean(JSON.parse(data.toString()));
  if (cached && valid(cached)) return;

  const response: Response = await fetch(base + file, { signal: AbortSignal.timeout(downloadTimeoutMs) });
  if (!response.ok) throw new Error(`Cannot download ${file} (HTTP ${response.status}).`);
  const data: Buffer = Buffer.from(await response.arrayBuffer());
  if (!valid(data)) throw new Error("MiniLM file verification failed.");
  await writeFile(path, data);
}

if (process.env.DATABASE_URL || process.env.DATABASE_URL_UNPOOLED) {
  await mkdir(join(directory, "onnx"), { recursive: true });
  await Promise.all([
    prepareAsset("tokenizer.json"),
    prepareAsset("tokenizer_config.json"),
    prepareAsset("onnx/model_quantized.onnx", modelDigest),
  ]);
}
