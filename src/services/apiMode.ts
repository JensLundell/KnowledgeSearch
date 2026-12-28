/* Resolves the active API mode and changes it through the shareable page URL. */

export enum ApiMode {
  Local = "local",
  Backend = "backend",
  Swagger = "remote-mock",
  Oracle = "oracle",
  Postgres = "postgres",
}

const modes: ApiMode[] = Object.values(ApiMode);
const MODE_PARAMETER: string = "apiMode";

function isApiMode(value: string | null): value is ApiMode {
  return modes.some((mode: ApiMode): boolean => mode === value);
}

export function selectedMode(): ApiMode {
  const override: string | null = new URLSearchParams(globalThis.location?.search).get(MODE_PARAMETER);
  if (isApiMode(override)) return override;
  const configured: string = import.meta.env.VITE_API_MODE?.trim() || ApiMode.Local;
  if (isApiMode(configured)) return configured;
  throw new Error(`Unsupported VITE_API_MODE. Choose one of ${modes.join(", ")}.`);
}

export function setApiMode(value: string): void {
  if (!isApiMode(value) || value === selectedMode()) return;
  const url: URL = new URL(window.location.href);
  url.searchParams.set(MODE_PARAMETER, value);
  // The service provider creates a fresh set of services and caches at page startup.
  window.location.assign(url.href);
}

export function swaggerBaseUrl(): string | undefined {
  return import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, "");
}
