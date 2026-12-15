/* Lets users select or clear a date range for the last article update. */

import { DatePickerInput } from "@mantine/dates";
import type { JSX } from "react";
import { Icon } from "../../shared/Icon";

type DateRange = [string | null, string | null];

export type LastUpdatedFilterProps = {
  value: DateRange;
  onChange: (range: DateRange) => void;
};

export function LastUpdatedFilter({ value, onChange }: LastUpdatedFilterProps): JSX.Element {
  return (
    <DatePickerInput
      type="range"
      label="Last updated"
      placeholder="Select date range"
      leftSection={<Icon name="calendar" size={16} />}
      value={value}
      onChange={onChange}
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
  );
}
