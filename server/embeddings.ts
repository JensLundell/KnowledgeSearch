/* Encode both article passages and questions with the same server-side MiniLM model. */

import { readFile } from "node:fs/promises";
import { Tokenizer } from "@huggingface/tokenizers";
import { env, InferenceSession, Tensor } from "onnxruntime-web";

type Encoder = { tokenizer: Tokenizer; session: InferenceSession };
const maxTokens: number = 256;
const dimensions: number = 384;
let encoder: Promise<Encoder> | undefined;

async function loadEncoder(): Promise<Encoder> {
  env.wasm.numThreads = 1;
  const [vocabulary, config, weights]: [string, string, Buffer] = await Promise.all([
    readFile("server/models/tokenizer.json", "utf8"),
    readFile("server/models/tokenizer_config.json", "utf8"),
    readFile("server/models/onnx/model_quantized.onnx"),
  ]);
  const tokenizer: Tokenizer = new Tokenizer(JSON.parse(vocabulary), JSON.parse(config));
  const session: InferenceSession = await InferenceSession.create(weights, { executionProviders: ["wasm"] });
  return { tokenizer, session };
}

export async function embed(text: string): Promise<number[]> {
  encoder ??= loadEncoder().catch((error: unknown): never => {
    encoder = undefined;
    throw error;
  });
  const { tokenizer, session }: Encoder = await encoder;
  const { ids }: { ids: number[] } = tokenizer.encode(text);
  // Leave the final separator in place if a long question needs truncation.
  if (ids.length > maxTokens) ids.splice(maxTokens - 1, ids.length - maxTokens);
  const tensor: (values: number[]) => Tensor = (values: number[]): Tensor =>
    new Tensor("int64", BigInt64Array.from(values, BigInt), [1, ids.length]);
  const output: InferenceSession.ReturnType = await session.run({
    input_ids: tensor(ids),
    attention_mask: tensor(ids.map((): number => 1)),
    token_type_ids: tensor(ids.map((): number => 0)),
  });
  // No padding in a single input. Normalizing the sum is equivalent to normalizing the mean.
  const tokens: Float32Array = output.last_hidden_state.data as Float32Array;
  const vector: number[] = new Array<number>(dimensions).fill(0);
  for (let index: number = 0; index < tokens.length; index++) vector[index % dimensions] += tokens[index];
  const length: number = Math.hypot(...vector);
  if (!length || tokens.length !== ids.length * dimensions) throw new Error("Unexpected MiniLM output.");
  return vector.map((value: number): number => value / length);
}
