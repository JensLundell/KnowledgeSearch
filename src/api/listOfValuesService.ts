export type SearchFilterValues = {
  categories: string[];
  tags: string[];
};

const LIST_OF_VALUES_ENDPOINT: string = "api/list-of-values.json";

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry: unknown): boolean => typeof entry === "string");
}

function isSearchFilterValues(value: unknown): value is SearchFilterValues {
  return typeof value === "object" && value !== null &&
    "categories" in value && isStringList(value.categories) &&
    "tags" in value && isStringList(value.tags);
}

export const ListOfValuesService: {
  getSearchValues: (signal: AbortSignal) => Promise<SearchFilterValues>;
} = {
  async getSearchValues(signal: AbortSignal): Promise<SearchFilterValues> {
    const url: string = `${import.meta.env.BASE_URL}${LIST_OF_VALUES_ENDPOINT}`;
    const response: Response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal,
    });

    if (!response.ok) {
      throw new Error(`List of values request failed (${response.status}).`);
    }

    const data: unknown = await response.json();
    signal.throwIfAborted();
    if (!isSearchFilterValues(data)) {
      throw new Error("The list of values response is invalid.");
    }
    return data;
  },
};
