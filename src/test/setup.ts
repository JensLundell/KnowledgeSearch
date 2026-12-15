/* Stubs network requests and element resize observation for browser component tests. */

import { beforeEach, vi } from "vite-plus/test";

beforeEach((): void => {
  if (typeof window === "undefined") return;
  vi.stubGlobal("fetch", vi.fn());
  // Mantine observes dropdown sizes. jsdom has no layout engine.
  vi.stubGlobal("ResizeObserver", class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  });
});
