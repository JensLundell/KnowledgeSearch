/* Lets users restrict results to one category or include all categories. */

import { NativeSelect } from "@mantine/core";
import type { ChangeEvent, JSX } from "react";

export type CategoryFilterProps = {
  value: string;
  categories: string[];
  onChange: (category: string) => void;
};

export function CategoryFilter({ value, categories, onChange }: CategoryFilterProps): JSX.Element {
  return (
    <NativeSelect
      label="Category"
      value={value}
      data={[{ value: "", label: "All categories" }, ...categories]}
      onChange={(event: ChangeEvent<HTMLSelectElement>): void => onChange(event.currentTarget.value)}
    />
  );
}
