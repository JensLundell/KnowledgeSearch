// @vitest-environment jsdom
/* Verifies that consumers use the nearest provider and report a missing provider. */

import { cleanup, renderHook, type RenderHookResult } from "@testing-library/react";
import type { JSX, ReactNode } from "react";
import { afterEach, expect, it } from "vite-plus/test";
import type { IServices } from "./interfaces/services";
import { createServices } from "./serviceFactory";
import { ServiceProvider } from "./ServiceProvider";
import { useServices } from "./useServices";

afterEach(cleanup);

it("requires a provider and resolves the nearest service set", (): void => {
  expect((): void => { renderHook(useServices); }).toThrow("ServiceProvider");

  const outer: IServices = createServices();
  const inner: IServices = createServices();
  const { result }: RenderHookResult<IServices, unknown> = renderHook(useServices, {
    wrapper: ({ children }: { children: ReactNode }): JSX.Element => (
      <ServiceProvider services={outer}>
        <ServiceProvider services={inner}>{children}</ServiceProvider>
      </ServiceProvider>
    ),
  });
  expect(result.current).toBe(inner);
});
