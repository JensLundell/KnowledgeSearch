/* Displays the full article and its metadata and moves focus to the title when opened. */

import { Alert, Button, CloseButton, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { useEffect, useRef } from "react";
import type { JSX, RefObject } from "react";
import { useArticleContent } from "./useArticleContent";
import type { ArticleResult } from "../../services/interfaces/articleService";
import { ARTICLE_PARAGRAPH_SEPARATOR, formatDate, formatViewCount } from "./articleFormatting";
import { ARTICLE_DETAIL_ID, ArticleTags } from "../search/ArticleResults";

const ARTICLE_DETAIL_HEADING_ID: string = "article-detail-title";

type ArticleDetailProps = {
  article: ArticleResult;
  onClose: () => void;
};

export default function ArticleDetail({ article, onClose }: ArticleDetailProps): JSX.Element {
  const { content, retry }: ReturnType<typeof useArticleContent> = useArticleContent(article);
  const titleRef: RefObject<HTMLHeadingElement | null> = useRef<HTMLHeadingElement>(null);

  useEffect((): void => {
    titleRef.current?.focus();
  }, [article.id]);

  return (
    <Paper component="article" id={ARTICLE_DETAIL_ID} aria-labelledby={ARTICLE_DETAIL_HEADING_ID} withBorder className="detail-panel">
      <Group justify="space-between" wrap="nowrap" align="flex-start" className="detail-header">
        <div>
          <Text size="xs" fw={600} c="dimmed" mb={4}>{article.id}</Text>
          <Title order={2} id={ARTICLE_DETAIL_HEADING_ID} ref={titleRef} tabIndex={-1} className="detail-title">
            {article.title}
          </Title>
        </div>
        <CloseButton aria-label="Close article" onClick={onClose} />
      </Group>
      <Stack gap="md" className="detail-content">
        <ArticleTags article={article} />
        <Group gap="sm">
          <Text size="xs" c="dimmed">Created {formatDate(article.createdDate)}</Text>
          <Text size="xs" c="dimmed">Updated {formatDate(article.lastUpdated)}</Text>
          <Text size="xs" c="dimmed">{formatViewCount(article.viewCount)} views</Text>
        </Group>
        {content === undefined && <Text role="status">Loading article…</Text>}
        {content === null && (
          <Alert color="red" title="Could not load the article">
            <Button variant="outline" onClick={retry}>Try again</Button>
          </Alert>
        )}
        {content?.split(ARTICLE_PARAGRAPH_SEPARATOR).map((paragraph: string): JSX.Element => (
          <Text key={paragraph} size="sm" lh={1.65} style={{ whiteSpace: "pre-line" }}>{paragraph}</Text>
        ))}
      </Stack>
    </Paper>
  );
}
