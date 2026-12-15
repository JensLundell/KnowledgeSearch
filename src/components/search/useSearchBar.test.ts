// @vitest-environment jsdom
/* Verifies that a late response cannot overwrite newer suggestions. */

import { act, cleanup, renderHook, type RenderHookResult } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { useSearchBar, type SearchBarProps, type SearchBarViewModel } from "./useSearchBar";

afterEach((): void => {
  cleanup();
  vi.useRealTimers();
});

it("keeps the newest suggestions when a cancelled lookup resolves late", async (): Promise<void> => {
  vi.useFakeTimers();
  const old: PromiseWithResolvers<string[]> = Promise.withResolvers<string[]>();
  const props: SearchBarProps = {
    value: "old",
    onChange: vi.fn(),
    onSearch: vi.fn(),
    loadSuggestions: vi.fn().mockReturnValueOnce(old.promise).mockResolvedValueOnce(["New result"]),
  };
  const hook: RenderHookResult<SearchBarViewModel, SearchBarProps> = renderHook(useSearchBar, { initialProps: props });
  hook.rerender({ ...props, value: "new" });
  await act(async (): Promise<void> => { await vi.runAllTimersAsync(); });
  expect(hook.result.current.suggestions).toEqual(["New result"]);

  await act(async (): Promise<void> => { old.resolve(["Old result"]); });
  expect(hook.result.current.suggestions).toEqual(["New result"]);
});
