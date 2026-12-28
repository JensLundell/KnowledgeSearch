-- Install pgvector and create an isolated, insert-once demo library.
CREATE EXTENSION IF NOT EXISTS vector;

CREATE SCHEMA knowledge_search;

CREATE TABLE knowledge_search.articles (
  id text PRIMARY KEY,
  version integer NOT NULL DEFAULT 1,
  title text NOT NULL,
  category text NOT NULL,
  tags text[] NOT NULL,
  created_date date NOT NULL,
  last_updated date NOT NULL,
  view_count integer NOT NULL,
  relevance_score integer NOT NULL CHECK (relevance_score BETWEEN 0 AND 100),
  content text NOT NULL
);

CREATE TABLE knowledge_search.passages (
  article_id text REFERENCES knowledge_search.articles(id),
  passage_no integer NOT NULL,
  passage_text text NOT NULL,
  terms tsvector NOT NULL,
  embedding vector(384) NOT NULL,
  PRIMARY KEY (article_id, passage_no)
);
