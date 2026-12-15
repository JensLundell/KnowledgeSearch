/* Suggests available tags and reports changes to the selected tags. */

import { TagsInput } from "@mantine/core";
import type { JSX } from "react";

export type TagsFilterProps = {
  value: string[];
  tags: string[];
  onChange: (tags: string[]) => void;
};

export function TagsFilter({ value, tags, onChange }: TagsFilterProps): JSX.Element {
  return (
    <TagsInput
      label="Tags"
      placeholder={value.length ? undefined : "Add tags"}
      data={tags}
      value={value}
      onChange={onChange}
      acceptValueOnBlur={false}
      clearable
      clearButtonProps={{ "aria-label": "Clear tags" }}
    />
  );
}
