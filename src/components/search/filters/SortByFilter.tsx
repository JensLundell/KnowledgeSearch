/* Lets users order results by relevance, last update, or view count. */

import { NativeSelect } from "@mantine/core";
import type { ChangeEvent, JSX } from "react";
import { SortOrder } from "../../../services/interfaces/articleService";
import { sortLabels } from "../searchOptions";

type SortOption = { value: SortOrder; label: string };
const sortOptions: SortOption[] = Object.values(SortOrder).map(
  (value: SortOrder): SortOption => ({ value, label: sortLabels[value] }),
);

export type SortByFilterProps = {
  value: SortOrder;
  onChange: (sort: SortOrder) => void;
};

export function SortByFilter({ value, onChange }: SortByFilterProps): JSX.Element {
  return (
    <NativeSelect
      label="Sort by"
      value={value}
      data={sortOptions}
      onChange={(event: ChangeEvent<HTMLSelectElement>): void => onChange(event.currentTarget.value as SortOrder)}
    />
  );
}
