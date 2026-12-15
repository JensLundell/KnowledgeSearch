/* Lets users order results by relevance, last update, or view count. */

import { NativeSelect } from "@mantine/core";
import type { ChangeEvent, JSX } from "react";
import { SortOrder } from "../../../services/interfaces/articleService";

const sortOptions: { value: SortOrder; label: string }[] = [
  { value: SortOrder.Relevance, label: "Relevance" },
  { value: SortOrder.Date, label: "Newest first" },
  { value: SortOrder.Popularity, label: "Most viewed" },
];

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
