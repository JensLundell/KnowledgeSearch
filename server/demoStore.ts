/* Keeps demo data per browser in temporary SQLite storage and commits each request atomically. */

import { DatabaseSync, type SQLOutputValue } from "node:sqlite";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Problem } from "./http.js";

export const minute: number = 60_000;
export const day: number = 24 * 60 * minute;
export const mappingLifetime: number = day + 60 * minute;
export const snapshotLifetime: number = 5 * minute;
const retention: number = 31 * day;
const cookieName: string = "kb_demo";
const databasePath: string = join(tmpdir(), "knowledge-search-demo-v1.sqlite");
// Bound temporary disk usage even when many independent demo sessions are created.
const maxDatabasePages: number = 16_384;
const busyTimeoutMs: number = 3000;
type Collection = "draft" | "retired" | "search" | "terms" | "cursor" | "createKey" | "searchKey" | "event" | "delivery";
type Row = Record<string, SQLOutputValue>;

export class DemoStore {
  constructor(private readonly db: DatabaseSync, private readonly session: string, readonly now: number) {}

  get<T>(collection: Collection, key: string): T | undefined {
    const row: Row | undefined = this.db.prepare(
      "SELECT data FROM records WHERE session=? AND collection=? AND id=? AND expires>?",
    ).get(this.session, collection, key, this.now);
    return row ? JSON.parse(String(row.data)) : undefined;
  }

  list<T>(collection: Collection): T[] {
    return this.db.prepare("SELECT data FROM records WHERE session=? AND collection=? AND expires>?")
      .all(this.session, collection, this.now).map((row: Row): T => JSON.parse(String(row.data)));
  }

  put(collection: Collection, key: string, data: unknown, lifetime: number = retention): void {
    this.db.prepare("INSERT OR REPLACE INTO records VALUES (?, ?, ?, ?, ?)")
      .run(this.session, collection, key, JSON.stringify(data), this.now + lifetime);
  }
}

export function withSession(request: Request, execute: (store: DemoStore) => Response): Response {
  const cookie: string | undefined = request.headers.get("cookie")?.split(";")
    .map((value: string): string => value.trim()).find((value: string): boolean => value.startsWith(cookieName + "="));
  const supplied: string = cookie?.slice(cookieName.length + 1) ?? "";
  const session: string = /^[a-f0-9-]{36}$/.test(supplied) ? supplied : crypto.randomUUID();
  const db: DatabaseSync = new DatabaseSync(databasePath);
  try {
    db.exec(`PRAGMA busy_timeout = ${busyTimeoutMs};
      PRAGMA max_page_count = ${maxDatabasePages};
      CREATE TABLE IF NOT EXISTS records (
        session TEXT, collection TEXT, id TEXT, data TEXT, expires INTEGER,
        PRIMARY KEY (session, collection, id)
      );
      CREATE INDEX IF NOT EXISTS expiry ON records(expires);
      BEGIN IMMEDIATE;`);
    const now: number = Date.now();
    db.prepare("DELETE FROM records WHERE expires<=?").run(now);
    const response: Response = execute(new DemoStore(db, session, now));
    db.exec("COMMIT");
    if (session !== supplied) {
      const secure: string = new URL(request.url).protocol === "https:" ? "; Secure" : "";
      response.headers.set("Set-Cookie", `${cookieName}=${session}; Path=/api/v1; HttpOnly; SameSite=Lax${secure}`);
    }
    return response;
  } catch (error: unknown) {
    // Closing the connection rolls back any uncommitted batch or write.
    if (error instanceof Problem) throw error;
    if (error instanceof Error && "code" in error && error.code === "ERR_SQLITE_ERROR") {
      throw new Problem(503, "Temporary demo storage is unavailable.");
    }
    throw error;
  } finally {
    db.close();
  }
}
