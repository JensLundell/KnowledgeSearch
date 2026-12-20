/* Shows an empty history message or lets users rerun saved searches. */

import { Group, Paper, Text, Title, UnstyledButton } from "@mantine/core";
import { useId, type JSX } from "react";
import { defaultOptions, type SearchOptions } from "../../services/interfaces/articleService";
import { Icon } from "../shared/Icon";
import { searchKey, type SearchRequest } from "./searchHistory";
import { sortLabels } from "./searchOptions";

type RecentSearchesProps = {
  history: SearchRequest[];
  onSearch: (entry: SearchRequest) => void;
};

function describeOptions({ category, tags, from, to, sort }: SearchOptions): string {
  const dates: string = from && to ? `${from} – ${to}` : from ? `From ${from}` : to ? `Until ${to}` : "";
  return [
    category && `Category: ${category}`,
    tags.length ? `Tags: ${tags.join(", ")}` : "",
    dates,
    sort !== defaultOptions.sort && sortLabels[sort],
  ].filter(Boolean).join(" · ");
}

export function RecentSearches({ history, onSearch }: RecentSearchesProps): JSX.Element {
  const headingId: string = useId();

  return (
    <Paper component="aside" withBorder className="history-panel" aria-labelledby={headingId}>
      <Group gap={9} wrap="nowrap" className="history-header">
        <span className="section-icon"><Icon name="clock" size={17} /></span>
        <Title order={2} id={headingId} className="small-heading">Recent searches</Title>
      </Group>
      {history.length === 0 ? (
        <Text size="sm" c="var(--text-muted)" p="sm">No recent searches</Text>
      ) : (
        <ul className="history-list">
          {history.map((entry: SearchRequest): JSX.Element => {
            const details: string = describeOptions(entry.options);
            return (
              <li key={searchKey(entry)}>
                <UnstyledButton className="history-item" onClick={(): void => onSearch(entry)}>
                  <Icon name="clock" size={15} />
                  <span>
                    {entry.query || "Search by options"}
                    {details && <Text component="span" display="block" size="xs" c="var(--text-muted)">{details}</Text>}
                  </span>
                  <Icon name="arrow" size={14} />
                </UnstyledButton>
              </li>
            );
          })}
        </ul>
      )}
    </Paper>
  );
}
