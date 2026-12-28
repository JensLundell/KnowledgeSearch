/* Bind each Neon query to its request cancellation signal and server-side timeout. */

import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { Problem } from "./http.js";

const timeoutMs: number = 15_000;
export type PostgresClient = { sql: NeonQueryFunction<false, false>; cancellation: AbortSignal };

export function createPostgresClient(signal: AbortSignal): PostgresClient {
  const connection: string | undefined = process.env.DATABASE_URL?.trim();
  if (!connection) throw new Problem(503, "PostgreSQL search is unavailable. Check the server configuration or try again later.");
  const cancellation: AbortSignal = AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]);
  cancellation.throwIfAborted();
  return { sql: neon(connection, { fetchOptions: { signal: cancellation } }), cancellation };
}
