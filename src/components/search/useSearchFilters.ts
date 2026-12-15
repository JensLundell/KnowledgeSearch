/* Manages filter panel state and loads category and tag choices for visible filters. */

import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { defaultOptions, type SearchOptions, type SortOrder } from "../../services/interfaces/articleService";
import type { SearchFilterValues } from "../../services/interfaces/listOfValuesService";
import type { SearchOptionsVisibility } from "../../services/interfaces/pageConfigurationService";
import type { IServices } from "../../services/interfaces/services";
import { useServices } from "../../services/useServices";

export type SearchFiltersProps = {
  options: SearchOptions;
  visibleOptions: Required<SearchOptionsVisibility>;
  valuesReloadKey: number;
  onChange: (options: SearchOptions) => void;
};

type DateRange = [string | null, string | null];

export type SearchFiltersViewModel = {
  expanded: boolean;
  canReset: boolean;
  hasHiddenOptions: boolean;
  values: SearchFilterValues;
  showValuesError: boolean;
  dateRange: DateRange;
  toggle: () => void;
  reset: () => void;
  retry: () => void;
  setCategory: (category: string) => void;
  setDateRange: (range: DateRange) => void;
  setTags: (tags: string[]) => void;
  setSort: (sort: SortOrder) => void;
};

export function useSearchFilters({
  options, visibleOptions, valuesReloadKey, onChange,
}: SearchFiltersProps): SearchFiltersViewModel {
  const { listOfValuesService }: IServices = useServices();
  const [expanded, setExpanded]: [boolean, Dispatch<SetStateAction<boolean>>] = useState(true);
  const [values, setValues]: [SearchFilterValues, Dispatch<SetStateAction<SearchFilterValues>>] =
    useState<SearchFilterValues>({ categories: [], tags: [] });
  const [valuesUnavailable, setValuesUnavailable]: [boolean, Dispatch<SetStateAction<boolean>>] = useState(false);
  const [retryCount, setRetryCount]: [number, Dispatch<SetStateAction<number>>] = useState(0);
  const needsValues: boolean = visibleOptions.category || visibleOptions.tags;
  const hasHiddenOptions: boolean = Object.values(visibleOptions).includes(false);
  const canReset: boolean = Boolean(
    options.category || options.tags.length || options.from || options.to || options.sort !== defaultOptions.sort,
  );

  useEffect((): (() => void) | undefined => {
    if (!needsValues) return;

    const controller: AbortController = new AbortController();
    setValuesUnavailable(false);
    listOfValuesService.getSearchValues(controller.signal)
      .then((result: SearchFilterValues): void => {
        if (!controller.signal.aborted) setValues(result);
      })
      .catch((): void => {
        if (!controller.signal.aborted) setValuesUnavailable(true);
      });
    return (): void => controller.abort();
  }, [listOfValuesService, needsValues, retryCount, valuesReloadKey]);

  return {
    expanded,
    canReset,
    hasHiddenOptions,
    values,
    showValuesError: needsValues && valuesUnavailable,
    dateRange: [options.from || null, options.to || null],
    toggle: (): void => setExpanded((previous: boolean): boolean => !previous),
    reset: (): void => onChange(defaultOptions),
    retry: (): void => setRetryCount((previous: number): number => previous + 1),
    setCategory: (category: string): void => onChange({ ...options, category }),
    setDateRange: ([from, to]: DateRange): void => onChange({ ...options, from: from ?? "", to: to ?? "" }),
    setTags: (tags: string[]): void => onChange({ ...options, tags }),
    setSort: (sort: SortOrder): void => onChange({ ...options, sort }),
  };
}
