import { Alert, Button, Collapse, Group, Paper, Text, Title, UnstyledButton } from "@mantine/core";
import { useEffect, useId, useState } from "react";
import type { Dispatch, JSX, SetStateAction } from "react";
import { defaultOptions, type SearchOptions, type SortOrder } from "../../api/articleApi";
import { ListOfValuesService, type SearchFilterValues } from "../../api/listOfValuesService";
import type { SearchOptionsVisibility } from "../../api/pageConfigurationApi";
import { Icon } from "../shared/Icon";
import { CategoryFilter } from "./filters/CategoryFilter";
import { LastUpdatedFilter } from "./filters/LastUpdatedFilter";
import { SortByFilter } from "./filters/SortByFilter";
import { TagsFilter } from "./filters/TagsFilter";

type SearchFiltersProps = {
  options: SearchOptions;
  visibleOptions: Required<SearchOptionsVisibility>;
  valuesReloadKey: number;
  onChange: (options: SearchOptions) => void;
};

export function SearchFilters({
  options, visibleOptions, valuesReloadKey, onChange,
}: SearchFiltersProps): JSX.Element {
  const {
    category: showCategory, dateRange: showDateRange, tags: showTags, sort: showSort,
  }: Required<SearchOptionsVisibility> = visibleOptions;
  const [expanded, setExpanded]: [boolean, Dispatch<SetStateAction<boolean>>] = useState(true);
  const [values, setValues]: [SearchFilterValues, Dispatch<SetStateAction<SearchFilterValues>>] =
    useState<SearchFilterValues>({ categories: [], tags: [] });
  const [valuesUnavailable, setValuesUnavailable]: [boolean, Dispatch<SetStateAction<boolean>>] = useState(false);
  const [retryCount, setRetryCount]: [number, Dispatch<SetStateAction<number>>] = useState(0);
  const needsValues: boolean = showCategory || showTags;
  const hasHiddenOptions: boolean = !(showCategory && showDateRange && showTags && showSort);
  const headingId: string = useId();
  const panelId: string = useId();
  const canReset: boolean = Boolean(
    options.category || options.tags.length || options.from || options.to || options.sort !== defaultOptions.sort,
  );

  useEffect((): (() => void) | undefined => {
    if (!needsValues) return;

    const controller: AbortController = new AbortController();
    setValuesUnavailable(false);
    ListOfValuesService.getSearchValues(controller.signal)
      .then((result: SearchFilterValues): void => {
        if (!controller.signal.aborted) setValues(result);
      })
      .catch((): void => {
        if (!controller.signal.aborted) setValuesUnavailable(true);
      });
    return (): void => controller.abort();
  }, [needsValues, retryCount, valuesReloadKey]);

  return (
    <Paper component="section" aria-labelledby={headingId} withBorder className="filter-panel">
      <Group justify="space-between" wrap="nowrap">
        <Title order={2} id={headingId} className="small-heading">
          <UnstyledButton
            className="filter-toggle"
            aria-expanded={expanded}
            aria-controls={panelId}
            onClick={(): void => setExpanded((previous: boolean): boolean => !previous)}
          >
            <span className="section-icon"><Icon name="filter" size={17} /></span>
            <span>Search options</span>
            <span className="filter-chevron"><Icon name="arrow" size={14} /></span>
          </UnstyledButton>
        </Title>
        {expanded && (
          <Button variant="subtle" size="compact-sm" disabled={!canReset} onClick={(): void => onChange(defaultOptions)}>
            Reset options
          </Button>
        )}
      </Group>
      <Collapse id={panelId} expanded={expanded} keepMountedMode="display-none">
        <div className="filter-body" inert={!expanded}>
          {needsValues && valuesUnavailable && (
            <Alert color="red" title="Filter choices unavailable" mb="sm" role="alert">
              <Text size="sm">The filter choices could not be loaded.</Text>
              <Button
                mt="sm" size="xs" variant="light" color="red"
                onClick={(): void => setRetryCount((previous: number): number => previous + 1)}
              >
                Retry loading choices
              </Button>
            </Alert>
          )}
          <div className="filter-grid" data-partial={hasHiddenOptions || undefined}>
            {showCategory && (
              <CategoryFilter
                value={options.category}
                categories={values.categories}
                onChange={(category: string): void => onChange({ ...options, category })}
              />
            )}
            {showDateRange && (
              <LastUpdatedFilter
                value={[options.from || null, options.to || null]}
                onChange={([from, to]: [string | null, string | null]): void =>
                  onChange({ ...options, from: from ?? "", to: to ?? "" })}
              />
            )}
            {showTags && (
              <TagsFilter value={options.tags} tags={values.tags}
                onChange={(tags: string[]): void => onChange({ ...options, tags })} />
            )}
            {showSort && (
              <SortByFilter value={options.sort}
                onChange={(sort: SortOrder): void => onChange({ ...options, sort })} />
            )}
          </div>
        </div>
      </Collapse>
    </Paper>
  );
}
