/* Keep large searches responsive by mounting one page of article rows at a time. */

import { Pagination, Paper } from "@mantine/core";
import type { JSX } from "react";
import { PAGE_SIZE, type ArticleResult } from "../../services/interfaces/articleService";

type ResultPagesProps = {
  articles: ArticleResult[];
  page: number;
  count: number;
  onPageChange: (page: number) => void;
  children: (article: ArticleResult) => JSX.Element;
};

export function ResultPages({ articles, page, count, onPageChange, children }: ResultPagesProps): JSX.Element {
  const total: number = Math.ceil(count / PAGE_SIZE);
  const controls: JSX.Element = (
    <Pagination
      total={total}
      value={page}
      onChange={onPageChange}
      size="sm"
      layout="responsive"
      hideWithOnePage
      my="sm"
      getControlProps={(control: string): Record<string, string> => ({ "aria-label": `Go to ${control} page` })}
      getItemProps={(item: number): Record<string, string> => ({ "aria-label": `Go to page ${item}` })}
    />
  );

  return (
    <>
      {controls}
      <Paper withBorder className="result-list">
        <ul tabIndex={-1} aria-label={`Results page ${page} of ${total}`}>
          {articles.map(children)}
        </ul>
      </Paper>
      {controls}
    </>
  );
}
