/* Resolves inline or on-demand article text and cancels stale reads on close, switch or retry. */

import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import type { ArticleResult } from "../../services/interfaces/articleService";

type ContentState = { article: ArticleResult; content: string | null };
type ArticleContent = { content: string | null | undefined; retry: () => void };

export function useArticleContent(article: ArticleResult): ArticleContent {
  const [state, setState]: [ContentState | undefined, Dispatch<SetStateAction<ContentState | undefined>>] =
    useState<ContentState>();
  const [attempt, setAttempt]: [number, Dispatch<SetStateAction<number>>] = useState(0);

  useEffect((): (() => void) | undefined => {
    if (!("loadContent" in article)) return;
    const controller: AbortController = new AbortController();
    article.loadContent(controller.signal)
      .then((content: string): void => {
        if (!controller.signal.aborted) setState({ article, content });
      })
      .catch((): void => {
        if (!controller.signal.aborted) setState({ article, content: null });
      });
    return (): void => controller.abort();
  }, [article, attempt]);

  function retry(): void {
    setState(undefined);
    setAttempt((previous: number): number => previous + 1);
  }

  const content: string | null | undefined = "content" in article
    ? article.content
    : state?.article === article ? state.content : undefined;
  return { content, retry };
}
