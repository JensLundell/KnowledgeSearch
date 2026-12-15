/* Defines the lookup contract and the category and tag values it returns. */

export type SearchFilterValues = {
  categories: string[];
  tags: string[];
};

export interface IListOfValuesService {
  getSearchValues(signal: AbortSignal): Promise<SearchFilterValues>;
}
