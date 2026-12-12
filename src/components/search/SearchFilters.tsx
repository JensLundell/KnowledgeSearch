import { Button, Group, NativeSelect, Paper, TagsInput, Title } from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import { useId } from "react";
import type { ChangeEvent, JSX } from "react";
import { categories, defaultOptions, SortOrder, type SearchOptions } from "../../api/articleApi";
import type { SearchOptionsVisibility } from "../../api/pageConfigurationApi";
import { Icon } from "../shared/Icons";

type SearchFiltersProps = {
  options: SearchOptions;
  availableTags: string[];
  visibleOptions: Required<SearchOptionsVisibility>;
  onChange: (options: SearchOptions) => void;
};

const sortOptions: { value: SortOrder; label: string }[] = [
  { value: SortOrder.Relevance, label: "Relevance" },
  { value: SortOrder.Date, label: "Newest first" },
  { value: SortOrder.Popularity, label: "Most viewed" },
];

export function SearchFilters({ options, availableTags, visibleOptions, onChange }: SearchFiltersProps): JSX.Element {
  const {
    category: showCategory, dateRange: showDateRange, tags: showTags, sort: showSort,
  }: Required<SearchOptionsVisibility> = visibleOptions;
  const hasHiddenOptions: boolean = !(showCategory && showDateRange && showTags && showSort);
  const headingId: string = useId();
  const canReset: boolean = Boolean(
    options.category || options.tags.length || options.from || options.to || options.sort !== defaultOptions.sort,
  );

  return (
    <Paper component="section" aria-labelledby={headingId} withBorder className="filter-panel">
      <Group justify="space-between" wrap="nowrap" mb={14}>
        <Group gap={9} wrap="nowrap">
          <span className="section-icon"><Icon name="filter" size={17} /></span>
          <Title order={2} id={headingId} className="small-heading">Search options</Title>
        </Group>
        <Button variant="subtle" size="compact-sm" disabled={!canReset} onClick={(): void => onChange(defaultOptions)}>
          Reset options
        </Button>
      </Group>
      <div className="filter-grid" data-partial={hasHiddenOptions || undefined}>
        {showCategory && (
          <NativeSelect
            label="Category"
            className="category-field"
            value={options.category}
            data={[{ value: "", label: "All categories" }, ...categories]}
            onChange={(event: ChangeEvent<HTMLSelectElement>): void => onChange({ ...options, category: event.currentTarget.value })}
          />
        )}
        {showDateRange && (
          <DatePickerInput
            type="range"
            label="Last updated"
            placeholder="Select date range"
            leftSection={<Icon name="calendar" size={16} />}
            value={[options.from || null, options.to || null]}
            onChange={([from, to]: [string | null, string | null]): void => onChange({ ...options, from: from ?? "", to: to ?? "" })}
            ariaLabels={{
              previousMonth: "Previous month",
              nextMonth: "Next month",
              monthLevelControl: "Choose month",
              previousYear: "Previous year",
              nextYear: "Next year",
              yearLevelControl: "Choose year",
              previousDecade: "Previous decade",
              nextDecade: "Next decade",
            }}
            allowSingleDateInRange
            clearable
            clearButtonProps={{ "aria-label": "Clear date range" }}
          />
        )}
        {showTags && (
          <TagsInput
            label="Tags"
            placeholder={options.tags.length ? undefined : "Add tags"}
            data={availableTags}
            value={options.tags}
            onChange={(tags: string[]): void => onChange({ ...options, tags })}
            acceptValueOnBlur={false}
            clearable
            clearButtonProps={{ "aria-label": "Clear tags" }}
          />
        )}
        {showSort && (
          <NativeSelect
            label="Sort by"
            value={options.sort}
            data={sortOptions}
            onChange={(event: ChangeEvent<HTMLSelectElement>): void => onChange({ ...options, sort: event.currentTarget.value as SortOrder })}
          />
        )}
      </div>
    </Paper>
  );
}
