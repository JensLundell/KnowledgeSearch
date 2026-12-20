/* Stubs browser APIs and isolates tests by resetting rendered components, storage and timers. */

import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vite-plus/test";

afterEach((): void => {
  if (typeof window !== "undefined") {
    cleanup();
    localStorage.clear();
  }
  if (vi.isFakeTimers()) vi.useRealTimers();
});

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
