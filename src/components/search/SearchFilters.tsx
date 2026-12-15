/* Renders the configured filters in a collapsible panel with reset and retry controls. */

import { Alert, Button, Collapse, Group, Paper, Text, Title, UnstyledButton } from "@mantine/core";
import { useId, type JSX } from "react";
import { Icon } from "../shared/Icon";
import { CategoryFilter } from "./filters/CategoryFilter";
import { LastUpdatedFilter } from "./filters/LastUpdatedFilter";
import { SortByFilter } from "./filters/SortByFilter";
import { TagsFilter } from "./filters/TagsFilter";
import { useSearchFilters, type SearchFiltersProps, type SearchFiltersViewModel } from "./useSearchFilters";

export function SearchFilters(props: SearchFiltersProps): JSX.Element {
  const vm: SearchFiltersViewModel = useSearchFilters(props);
  const { options, visibleOptions }: SearchFiltersProps = props;
  const headingId: string = useId();
  const panelId: string = useId();

  return (
    <Paper component="section" aria-labelledby={headingId} withBorder className="filter-panel">
      <Group justify="space-between" wrap="nowrap">
        <Title order={2} id={headingId} className="small-heading">
          <UnstyledButton
            className="filter-toggle"
            aria-expanded={vm.expanded}
            aria-controls={panelId}
            onClick={vm.toggle}
          >
            <span className="section-icon"><Icon name="filter" size={17} /></span>
            <span>Search options</span>
            <span className="filter-chevron"><Icon name="arrow" size={14} /></span>
          </UnstyledButton>
        </Title>
        {vm.expanded && (
          <Button variant="subtle" size="compact-sm" disabled={!vm.canReset} onClick={vm.reset}>
            Reset options
          </Button>
        )}
      </Group>
      <Collapse id={panelId} expanded={vm.expanded} keepMountedMode="display-none">
        <div className="filter-body" inert={!vm.expanded}>
          {vm.showValuesError && (
            <Alert color="red" title="Filter choices unavailable" mb="sm" role="alert">
              <Text size="sm">The filter choices could not be loaded.</Text>
              <Button
                mt="sm" size="xs" variant="light" color="red"
                onClick={vm.retry}
              >
                Retry loading choices
              </Button>
            </Alert>
          )}
          <div className="filter-grid" data-partial={vm.hasHiddenOptions || undefined}>
            {visibleOptions.category && (
              <CategoryFilter value={options.category} categories={vm.values.categories} onChange={vm.setCategory} />
            )}
            {visibleOptions.dateRange && (
              <LastUpdatedFilter value={vm.dateRange} onChange={vm.setDateRange} />
            )}
            {visibleOptions.tags && (
              <TagsFilter value={options.tags} tags={vm.values.tags} onChange={vm.setTags} />
            )}
            {visibleOptions.sort && (
              <SortByFilter value={options.sort} onChange={vm.setSort} />
            )}
          </div>
        </div>
      </Collapse>
    </Paper>
  );
}
