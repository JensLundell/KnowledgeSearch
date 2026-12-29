/* Renders result previews and handles loading, empty, and error states with a retry action. */

import { Alert, Badge, Button, Group, Paper, Progress, Skeleton, Stack, Text, Title, UnstyledButton } from "@mantine/core";
import { memo, useId, useRef } from "react";
import type { JSX, NamedExoticComponent, Ref, RefObject } from "react";
import type { ArticleResult } from "../../services/interfaces/articleService";
import { ARTICLE_PARAGRAPH_SEPARATOR, formatDate, formatViewCount } from "../article/articleFormatting";
import { Icon } from "../shared/Icon";
import { ResultPages } from "./ResultPages";

const RESULTS_LOADING_ROWS: number[] = [1, 2, 3];

export const ARTICLE_DETAIL_ID: string = "selected-article";

export function ArticleTags({ article }: { article: ArticleResult }): JSX.Element {
  return (
    <Group gap={6}>
      <Badge variant="light" color="blue" radius="sm" className="article-tag">{article.category}</Badge>
      {article.tags.map((tag: string): JSX.Element => (
        <Badge key={tag} variant="light" color="gray" radius="sm" className="article-tag">{tag}</Badge>
      ))}
    </Group>
  );
}

type ArticleResultsProps = {
  articles?: ArticleResult[];
  page: number;
  total: number;
  onPageChange: (page: number) => void;
  query: string;
  error?: string;
  headingRef?: Ref<HTMLHeadingElement>;
  onRetry: () => void;
  selectedArticleId?: string;
  selectedButtonRef?: Ref<HTMLButtonElement>;
  onOpen: (article: ArticleResult) => void;
};

export const ArticleResults: NamedExoticComponent<ArticleResultsProps> = memo(function ArticleResults({
  articles, page, total: count, onPageChange, query, error, selectedArticleId, headingRef, selectedButtonRef, onOpen, onRetry,
}: ArticleResultsProps): JSX.Element {
  const section: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  function navigate(next: number): void {
    section.current?.focus({ preventScroll: true });
    section.current?.scrollIntoView({ block: "start" });
    onPageChange(next);
  }
  const headingId: string = useId();
  const loading: boolean = articles === undefined;

  return (
    <section ref={section} tabIndex={-1} aria-labelledby={headingId} aria-busy={loading}>
      <Group justify="space-between" align="baseline" gap={8} className="results-header">
        <Title order={2} id={headingId} ref={headingRef} tabIndex={-1}>Search results</Title>
        <Text size="sm" role="status" className="result-count">
          {loading && "Searching…"}
          {articles && !error && (
            <>{count} {count === 1 ? "article" : "articles"}{query && <> for “{query}”</>}</>
          )}
        </Text>
      </Group>
      {loading && (
        <Paper withBorder p="lg" aria-hidden="true">
          <Stack gap="lg">
            {RESULTS_LOADING_ROWS.map((index: number): JSX.Element => (
              <div key={index}>
                <Skeleton height={18} width="43%" mb={10} />
                <Skeleton height={12} width="85%" mb={8} />
                <Skeleton height={12} width="60%" />
              </div>
            ))}
          </Stack>
        </Paper>
      )}
      {error && (
        <Alert color="red" title="Search unavailable" role="alert">
          <Text size="sm">{error}</Text>
          <Button mt="sm" size="xs" variant="light" color="red"
            onClick={onRetry}>Try again</Button>
        </Alert>
      )}
      {articles && !error && count === 0 && (
        <Paper withBorder className="empty-results">
          <span className="article-icon"><Icon name="search" /></span>
          <Title order={3} size="h4" mt="sm">No articles found</Title>
          <Text size="sm" c="dimmed" mt={4}>Try a different keyword or broaden your search filters.</Text>
        </Paper>
      )}
      {articles && count > 0 && (
        <ResultPages articles={articles} page={page} count={count} onPageChange={navigate}>
          {(article: ArticleResult): JSX.Element => (
            <li key={article.id} className="result-row" data-selected={article.id === selectedArticleId ? "" : undefined}>
              <span className="article-icon"><Icon name="file" size={21} /></span>
              <div className="result-body">
                <Group gap="xs">
                  <Text component="div" className="article-id">{article.id}</Text>
                  {article.matchedInSource && <Text size="xs" c="dimmed">Matched in full article</Text>}
                </Group>
                <Title order={3} className="result-title">
                  <UnstyledButton
                    ref={article.id === selectedArticleId ? selectedButtonRef : undefined}
                    aria-current={article.id === selectedArticleId || undefined}
                    aria-controls={article.id === selectedArticleId ? ARTICLE_DETAIL_ID : undefined}
                    onClick={(): void => onOpen(article)}
                  >
                    {article.title}
                  </UnstyledButton>
                </Title>
                <Text size="sm" className="result-preview" lineClamp={2}>
                  {"preview" in article ? article.preview : article.content.split(ARTICLE_PARAGRAPH_SEPARATOR, 1)[0]}
                </Text>
                <ArticleTags article={article} />
                <Group gap={15} mt={11} className="result-meta">
                  <span><Icon name="calendar" size={14} /> Updated {formatDate(article.lastUpdated)}</span>
                  <span><Icon name="eye" size={15} /> {formatViewCount(article.viewCount)} views</span>
                </Group>
              </div>
              <div className="relevance">
                <Text size="sm" fw={700} className="relevance-score">{article.relevanceScore}%</Text>
                <Progress value={article.relevanceScore} aria-label="Relevance score" size={4} />
                <Text size="xs" className="relevance-label">Relevance</Text>
              </div>
            </li>
          )}
        </ResultPages>
      )}
    </section>
  );
});
