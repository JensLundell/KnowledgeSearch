/* Displays branding, API settings and utility icons shared across pages. */

import { Group } from "@mantine/core";
import type { JSX } from "react";
import { ApiModeMenu } from "./ApiModeMenu";
import { Icon } from "../components/shared/Icon";

export function Header(): JSX.Element {
  return (
    <header className="workspace-header">
      <Group className="header-inner" gap="xs" justify="space-between" wrap="nowrap">
        <Group className="header-brand" gap="xs" wrap="nowrap">
          <img className="brand-icon" src="/favicon.svg" alt="" />
          <img className="brand-wordmark" src="/knowledge-wordmark.svg" alt="Knowledge Inc." />
        </Group>
        <Group wrap="nowrap" className="utility-icons">
          <span role="img" aria-label="Search"><Icon name="search" /></span>
          <span role="img" aria-label="Notifications"><Icon name="bell" /></span>
          <span role="img" aria-label="Help"><Icon name="help" /></span>
          <ApiModeMenu />
          <span role="img" aria-label="Profile"><Icon name="profile" size={24} /></span>
        </Group>
      </Group>
    </header>
  );
}
