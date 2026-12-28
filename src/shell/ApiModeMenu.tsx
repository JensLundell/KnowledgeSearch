/* Lets the user switch the current page's API source and identifies the active mode. */

import { ActionIcon, CheckIcon, Menu, Text } from "@mantine/core";
import type { JSX } from "react";
import { Icon } from "../components/shared/Icon";
import { ApiMode, selectedMode, setApiMode, swaggerBaseUrl } from "../services/apiMode";

type ModeLabel = { name: string; description: string };
const labels: Record<ApiMode, ModeLabel> = {
  [ApiMode.Local]: { name: "Local articles", description: "Search bundled JSON files in your browser." },
  [ApiMode.Backend]: { name: "Vercel demo API", description: "Search the sample library on the server." },
  [ApiMode.Swagger]: { name: "Swagger Studio mock", description: "Use sample responses from Swagger Studio." },
  [ApiMode.Oracle]: { name: "Oracle 26ai", description: "Combine keyword and vector search." },
  [ApiMode.Postgres]: { name: "PostgreSQL (Neon)", description: "Search with full text and pgvector." },
};

export function ApiModeMenu(): JSX.Element {
  const current: ApiMode = selectedMode();
  const title: string = `API settings · ${labels[current].name}`;

  return (
    <Menu
      position="bottom-end"
      width="min(20rem, 100vw - 2rem)"
      shadow="md"
      radius="md"
      checkIcon={<CheckIcon size="0.85rem" aria-hidden />}
    >
      <Menu.Target>
        <ActionIcon variant="subtle" color="gray.8" size="lg" radius="md" aria-label="API settings" title={title}>
          <Icon name="settings" />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown className="api-mode-menu" aria-label="API mode">
        <Menu.Label c="var(--text-muted)">API mode</Menu.Label>
        <Menu.RadioGroup value={current} onChange={setApiMode}>
          {Object.values(ApiMode).map((mode: ApiMode): JSX.Element => {
            const { name, description }: ModeLabel = labels[mode];
            const unavailable: boolean = mode === ApiMode.Swagger && !swaggerBaseUrl();
            return (
              <Menu.RadioItem key={mode} value={mode} disabled={unavailable} closeMenuOnClick>
                <Text component="span" display="block" size="sm" fw={600}>{name}</Text>
                <Text component="span" display="block" size="xs" c="var(--text-muted)">
                  {unavailable ? "Set VITE_API_BASE_URL to enable this mock." : description}
                </Text>
              </Menu.RadioItem>
            );
          })}
        </Menu.RadioGroup>
      </Menu.Dropdown>
    </Menu>
  );
}
