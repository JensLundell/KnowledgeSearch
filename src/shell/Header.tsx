import { Group, Text } from "@mantine/core";
import type { JSX } from "react";
import { Icon } from "../components/shared/Icons";

export function Header(): JSX.Element {
  return (
    <header className="workspace-header">
      <Group className="header-inner" justify="space-between" wrap="nowrap">
        <Group gap={12} wrap="nowrap">
          <span className="brand-icon"><Icon name="book" size={20} /></span>
          <Text className="brand-name">Knowledge</Text>
        </Group>
        <Group gap={17} wrap="nowrap" className="utility-icons">
          <span role="img" aria-label="Search"><Icon name="search" /></span>
          <span role="img" aria-label="Notifications"><Icon name="bell" /></span>
          <span role="img" aria-label="Help"><Icon name="help" /></span>
          <span role="img" aria-label="Profile"><Icon name="profile" size={24} /></span>
        </Group>
      </Group>
    </header>
  );
}
