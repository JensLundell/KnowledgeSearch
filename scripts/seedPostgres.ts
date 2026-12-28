/* Create a fresh Neon demo schema and populate it atomically from the local article library. */

import { readFile } from "node:fs/promises";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import type { Article } from "../src/services/interfaces/articleService.ts";
import { embed } from "../server/embeddings.ts";
import "./prepareModel.ts";

type Passage = { article_id: string; passage_no: number; passage_text: string; embedding: number[] };
const passageWidth: number = 560;
const overlap: number = 70;
const sentenceThreshold: number = passageWidth * 0.64;
const wordThreshold: number = passageWidth * 0.6;

// Prefer sentence boundaries and overlap adjacent passages without starting mid-word.
function* split(content: string): Generator<string> {
  let start: number = 0;
  while (start < content.length) {
    let end: number = Math.min(start + passageWidth, content.length);
    if (end < content.length) {
      const chunk: string = content.slice(start, end);
      const boundary: RegExpExecArray | undefined = [...chunk.matchAll(/[.!?]\s+|\n+/g)].at(-1);
      const space: number = chunk.lastIndexOf(" ");
      if (boundary && boundary.index > sentenceThreshold) end = start + boundary.index + boundary[0].length;
      else if (space > wordThreshold) end = start + space;
    }
    yield content.slice(start, end).trim();
    if (end === content.length) break;
    start = end - overlap;
    const nextWord: number = content.slice(start, end).search(/\s/);
    if (nextWord >= 0) start += nextWord + 1;
  }
}

async function seed(connection: string): Promise<void> {
  const sql: NeonQueryFunction<false, false> = neon(connection);
  const [check]: Record<string, unknown>[] = await sql`SELECT to_regnamespace('knowledge_search') IS NOT NULL AS present`;
  if (check.present) {
    console.log("The knowledge_search schema exists. No changes made.");
    return;
  }

  const articles: Article[] = JSON.parse(await readFile("public/api/articles.json", "utf8"));
  const passages: Passage[] = [];
  for (const article of articles) {
    let passageNo: number = 0;
    for (const passage of split(article.content)) {
      passages.push({
        article_id: article.id, passage_no: ++passageNo, passage_text: passage,
        embedding: await embed(article.title + "\n" + passage),
      });
    }
  }

  // Neon HTTP accepts one command per query. Keep the simple DDL and both inserts in one transaction.
  const ddl: string = await readFile("database/postgres-search.sql", "utf8");
  const statements: string[] = ddl.split(/;\s*(?:\n|$)/).filter((part: string): boolean => Boolean(part.trim()));
  await sql.transaction([
    ...statements.map((statement: string): ReturnType<typeof sql.query<false, false>> => sql.query(statement)),
    sql`INSERT INTO knowledge_search.articles
          (id, title, category, tags, created_date, last_updated, view_count, relevance_score, content)
        SELECT id, title, category, tags, "createdDate", "lastUpdated", "viewCount", "relevanceScore", content
        FROM jsonb_to_recordset(${JSON.stringify(articles)}::jsonb) AS source(
          id text, title text, category text, tags text[], "createdDate" date, "lastUpdated" date,
          "viewCount" integer, "relevanceScore" integer, content text)`,
    sql`INSERT INTO knowledge_search.passages (article_id, passage_no, passage_text, terms, embedding)
        SELECT a.id, p.passage_no, p.passage_text,
          setweight(to_tsvector('english', a.title), 'A') ||
          setweight(to_tsvector('english', a.category || ' ' || array_to_string(a.tags, ' ')), 'B') ||
          to_tsvector('english', p.passage_text), p.embedding::text::vector
        FROM jsonb_to_recordset(${JSON.stringify(passages)}::jsonb) AS p(
          article_id text, passage_no integer, passage_text text, embedding jsonb)
        JOIN knowledge_search.articles a ON a.id = p.article_id`,
  ]);
  console.log(`Imported ${articles.length} articles and ${passages.length} passages.`);
}

const connection: string | undefined = process.env.DATABASE_URL_UNPOOLED;
if (!connection) throw new Error("Set DATABASE_URL_UNPOOLED in .env.local before seeding.");
try {
  await seed(connection);
} catch (error: unknown) {
  // Connection errors may contain credentials. Report the database code only.
  const code: unknown = error instanceof Error && "code" in error ? error.code : "setup error";
  console.error("PostgreSQL import failed.", code);
  process.exitCode = 1;
}
