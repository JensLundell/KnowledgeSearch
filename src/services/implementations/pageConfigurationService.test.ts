/* Tests page lookup, cancellation, and rejection of missing or invalid configurations. */

import { expect, it, vi } from "vite-plus/test";
import { PageSection, type PageConfiguration } from "../interfaces/pageConfigurationService";
import { createPageConfigurationService } from "./pageConfigurationService";

const page: PageConfiguration = {
  id: "support", title: "Support", description: "", sections: [PageSection.SearchOptions], filters: ["category"],
};

it("requests the configured page and forwards cancellation", async (): Promise<void> => {
  vi.stubEnv("VITE_API_MODE", "local");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(page)));
  const signal: AbortSignal = new AbortController().signal;
  expect(await createPageConfigurationService().loadPageConfiguration(page.id, signal)).toEqual(page);
  expect(fetch).toHaveBeenCalledWith("/api/pages/support.json", expect.objectContaining({ signal }));
});

it("requests the encoded page ID under the configured API base URL", async (): Promise<void> => {
  const pageId: string = "customer support";
  const baseUrl: string = "https://example.com/v1";
  vi.stubEnv("VITE_API_MODE", "remote-mock");
  vi.stubEnv("VITE_API_BASE_URL", baseUrl);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ ...page, id: pageId })));
  await createPageConfigurationService().loadPageConfiguration(pageId, new AbortController().signal);
  expect(fetch).toHaveBeenCalledWith(`${baseUrl}/pages/customer%20support`, expect.anything());
});

it("rejects missing pages, mismatched IDs, missing fields and unsupported filters", async (): Promise<void> => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(null, { status: 404 })));
  const load: () => Promise<PageConfiguration> = (): Promise<PageConfiguration> =>
    createPageConfigurationService().loadPageConfiguration(page.id, new AbortController().signal);
  await expect(load()).rejects.toThrow("404");
  for (const invalid of [{ ...page, id: "other" }, { ...page, title: undefined }, { ...page, filters: ["unknown"] }]) {
    vi.mocked(fetch).mockResolvedValueOnce(Response.json(invalid));
    await expect(load()).rejects.toThrow("invalid");
  }
});
