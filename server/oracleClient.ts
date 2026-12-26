/* Authenticates the server with Oracle REST Data Services and shares a short-lived token per instance. */

import { Buffer } from "node:buffer";
import { Problem } from "./http.js";

const requestTimeoutMs: number = 15_000;
const renewBeforeExpiryMs: number = 30_000;
const millisecondsPerSecond: number = 1000;
const unauthorized: number = 401;

type Token = { value: string; expires: number };
type OracleOperation = "values" | "article" | "suggest" | "search";
export type OracleReader = (operation: OracleOperation, input?: object, signal?: AbortSignal) => Promise<unknown>;

export function oracleUnavailable(): Problem {
  return new Problem(503, "Oracle search is unavailable. Check the server configuration or try again later.");
}

export function createOracleReader(): OracleReader {
  const base: string | undefined = process.env.ORACLE_ORDS_URL?.trim();
  const id: string | undefined = process.env.ORACLE_CLIENT_ID?.trim();
  const secret: string | undefined = process.env.ORACLE_CLIENT_SECRET?.trim();
  if (!base || !id || !secret || !URL.canParse(base)) throw oracleUnavailable();
  const root: URL = new URL(base);
  if (root.protocol !== "https:" || root.username || root.password || root.search || root.hash) {
    throw oracleUnavailable();
  }
  if (!root.pathname.endsWith("/")) root.pathname += "/";
  const credentials: string = Buffer.from(id + ":" + secret).toString("base64");
  let current: Token | undefined;
  let pending: Promise<Token> | undefined;

  async function authenticate(): Promise<Token> {
    const response: Response = await fetch(new URL("oauth/token", root), {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(requestTimeoutMs),
      headers: { Authorization: "Basic " + credentials, "Content-Type": "application/x-www-form-urlencoded" },
      body: "grant_type=client_credentials",
    });
    if (!response.ok) throw oracleUnavailable();
    const data: unknown = await response.json();
    if (!data || typeof data !== "object" ||
        !("access_token" in data) || typeof data.access_token !== "string" || !data.access_token ||
        !("expires_in" in data) || typeof data.expires_in !== "number" || data.expires_in <= 0) {
      throw oracleUnavailable();
    }
    current = { value: data.access_token, expires: Date.now() + data.expires_in * millisecondsPerSecond };
    return current;
  }

  async function token(): Promise<Token> {
    if (current && current.expires > Date.now() + renewBeforeExpiryMs) return current;
    // An aborted browser request must not cancel another caller's token refresh.
    pending ??= authenticate().finally((): void => { pending = undefined; });
    return pending;
  }

  return async (operation: OracleOperation, input: object = {}, signal?: AbortSignal): Promise<unknown> => {
    const timeout: AbortSignal = AbortSignal.timeout(requestTimeoutMs);
    const cancellation: AbortSignal = signal ? AbortSignal.any([timeout, signal]) : timeout;
    async function send(retry: boolean): Promise<unknown> {
      cancellation.throwIfAborted();
      const access: Token = await token();
      const response: Response = await fetch(new URL("kb-search/v1/query", root), {
        method: "POST",
        redirect: "error",
        signal: cancellation,
        headers: { Authorization: "Bearer " + access.value, "Content-Type": "application/json" },
        body: JSON.stringify({ ...input, operation }),
      });
      if (response.status === unauthorized && retry) {
        await response.body?.cancel();
        if (current === access) current = undefined;
        return send(false);
      }
      if (response.status === 404 && operation === "article") throw new Problem(404, "Article unavailable.");
      if (!response.ok) throw oracleUnavailable();
      return response.json();
    }

    try {
      return await send(true);
    } catch (error: unknown) {
      if (error instanceof Problem) throw error;
      throw oracleUnavailable();
    }
  };
}
