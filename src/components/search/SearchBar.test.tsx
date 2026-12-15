// @vitest-environment jsdom
/* Checks that suggestions wait for a pause in typing and that selecting one submits it. */

import { MantineProvider } from "@mantine/core";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState, type Dispatch, type JSX, type SetStateAction } from "react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import type { IArticleService } from "../../services/interfaces/articleService";
import { SearchBar } from "./SearchBar";

afterEach((): void => {
  cleanup();
  vi.useRealTimers();
});

it("debounces eligible input and submits the chosen suggestion", async (): Promise<void> => {
  vi.useFakeTimers();
  const debounceMs: number = 250;
  const title: string = "Reset a password";
  const load: IArticleService["suggestArticles"] = vi.fn().mockResolvedValue([title]);
  const submit: (query: string) => void = vi.fn();

  function ControlledBar(): JSX.Element {
    const [text, setText]: [string, Dispatch<SetStateAction<string>>] = useState("");
    return <SearchBar value={text} onChange={setText} onSearch={submit} loadSuggestions={load} />;
  }

  render(<MantineProvider env="test"><ControlledBar /></MantineProvider>);
  const input: HTMLElement = screen.getByLabelText("Search articles", { selector: "input" });
  const type: (value: string) => void = (value: string): void => {
    fireEvent.change(input, { target: { value } });
  };
  async function advance(ms: number): Promise<void> {
    await act(async (): Promise<void> => { await vi.advanceTimersByTimeAsync(ms); });
  }

  type("r");
  await advance(debounceMs);
  expect(load).not.toHaveBeenCalled();
  type("re");
  await advance(debounceMs - 1);
  type("reset");
  await advance(debounceMs - 1);
  expect(load).not.toHaveBeenCalled();
  await advance(1);
  expect(load).toHaveBeenCalledExactlyOnceWith("reset", expect.any(AbortSignal));
  fireEvent.click(screen.getByRole("option", { name: title }));
  expect(submit).toHaveBeenCalledExactlyOnceWith(title);
});
