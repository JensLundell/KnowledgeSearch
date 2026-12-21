/* Validates demo requests against the published schemas and produces consistent HTTP problem responses. */

import { Ajv, type ValidateFunction } from "ajv";
import addFormats from "ajv-formats";
import specification from "../public/api-docs/Knowledge-Search-OpenAPI.json" with { type: "json" };

const validator: Ajv = new Ajv({ strict: false, ownProperties: true });
addFormats(validator);
validator.addSchema({ components: specification.components }, "knowledge");

export function schema<T>(name: keyof typeof specification.components.schemas): (data: unknown) => T {
  const validate: ValidateFunction<T> = validator.compile<T>({ $ref: "knowledge#/components/schemas/" + name });
  return (data: unknown): T => {
    if (validate(data)) return data;
    const field: string = validate.errors?.[0]?.instancePath || "/";
    throw new Problem(422, validate.errors?.[0]?.message ?? "Invalid request.", field);
  };
}

const titles: Record<number, string> = {
  400: "Bad request", 404: "Not found", 405: "Method not allowed", 409: "Conflict",
  410: "Snapshot expired", 412: "Precondition failed", 413: "Payload too large",
  415: "Unsupported media type", 422: "Invalid input", 428: "Precondition required",
  500: "Internal error", 503: "Service unavailable",
};

const problemCodes: Record<number, string> = {
  409: "IDEMPOTENCY_KEY_REUSED", 410: "CURSOR_EXPIRED", 412: "STALE_REVISION",
  422: "VALIDATION_ERROR", 428: "IF_MATCH_REQUIRED", 503: "UNAVAILABLE",
};

export class Problem extends Error {
  constructor(readonly status: number, detail: string, readonly field?: string) {
    super(detail);
  }

  response(requestId: string): Response {
    const title: string = titles[this.status];
    const code: string = problemCodes[this.status] ?? title.toUpperCase().replaceAll(" ", "_");
    return Response.json({
      type: "https://knowledge.example.com/problems/" + code.toLowerCase().replaceAll("_", "-"),
      title, status: this.status, code, detail: this.message, field: this.field, requestId,
    }, { status: this.status, headers: { "Content-Type": "application/problem+json" } });
  }
}

export function requireId(value: string): string {
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(value)) throw new Problem(422, "Invalid identifier.");
  return value;
}

export function idempotencyKey(request: Request): string {
  const key: string | null = request.headers.get("Idempotency-Key");
  if (!key || !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(key)) {
    throw new Problem(400, "Supply an Idempotency-Key UUID.");
  }
  return key.toLowerCase();
}

export function queryFields(params: URLSearchParams, allowed: string[]): void {
  for (const name of params.keys()) {
    if (!allowed.includes(name) || params.getAll(name).length !== 1) {
      throw new Problem(422, "Unknown or repeated query parameter.");
    }
  }
}

export function utcDate(time: number): string {
  return new Date(time).toISOString().split("T")[0];
}

export function checkDates(from: string, to: string, field: string = "/from"): void {
  if (from && to && from > to) throw new Problem(422, "The start date must be on or before the end date.", field);
}

const kibibyte: number = 1024;
const limits: Record<string, number> = { search: 16 * kibibyte, analytics: 256 * kibibyte, articles: kibibyte ** 2 };

export async function readBody(request: Request, resource: string): Promise<unknown> {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    throw new Problem(415, "Send a JSON request body.");
  }
  if (!request.body) throw new Problem(400, "Missing JSON body.");
  const reader: ReadableStreamDefaultReader<Uint8Array> = request.body.getReader();
  const decoder: TextDecoder = new TextDecoder("utf-8", { fatal: true });
  let size: number = 0;
  let body: string = "";
  try {
    while (true) {
      const chunk: ReadableStreamReadResult<Uint8Array> = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > limits[resource]) {
        await reader.cancel();
        throw new Problem(413, "Request exceeds the size limit.");
      }
      body += decoder.decode(chunk.value, { stream: true });
    }
    return JSON.parse(body + decoder.decode());
  } catch (error: unknown) {
    if (error instanceof Problem) throw error;
    throw new Problem(400, "Malformed UTF-8 JSON.");
  }
}
