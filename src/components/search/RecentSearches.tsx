/* Shows saved searches or example queries and lets users run them again. */

import { Group, Paper, Title, UnstyledButton } from "@mantine/core";
import { useId, type JSX } from "react";
import { Icon } from "../shared/Icon";

type RecentSearchesProps = {
  history: string[];
  exampleQueries: string[];
  onSearch: (query: string) => void;
};

export function RecentSearches({ history, exampleQueries, onSearch }: RecentSearchesProps): JSX.Element {
  const headingId: string = useId();

  return (
    <Paper component="aside" withBorder className="history-panel" aria-labelledby={headingId}>
      <Group gap={9} wrap="nowrap" className="history-header">
        <span className="section-icon"><Icon name="clock" size={17} /></span>
        <Title order={2} id={headingId} className="small-heading">Recent searches</Title>
      </Group>
      <ul className="history-list">
        {(history.length ? history : exampleQueries).map((query: string): JSX.Element => (
          <li key={query}>
            <UnstyledButton className="history-item" onClick={(): void => onSearch(query)}>
              <Icon name={history.length ? "clock" : "search"} size={15} />
              <span>{query}</span>
              <Icon name="arrow" size={14} />
            </UnstyledButton>
          </li>
        ))}
      </ul>
    </Paper>
  );
}
