/* Displays autocomplete suggestions and submits typed or selected queries. */

import { Autocomplete, Button, type OptionsFilter } from "@mantine/core";
import type { JSX, SubmitEvent } from "react";
import { Icon } from "../shared/Icon";
import { useSearchBar, type SearchBarProps, type SearchBarViewModel } from "./useSearchBar";

export function SearchBar(props: SearchBarProps): JSX.Element {
  const vm: SearchBarViewModel = useSearchBar(props);

  return (
    <form className="search-form" role="search" onSubmit={(event: SubmitEvent<HTMLFormElement>): void => {
      event.preventDefault();
      vm.submit();
    }}>
      <Autocomplete
        aria-label="Search articles"
        placeholder="Search articles or topics"
        leftSection={<Icon name="search" />}
        size="md"
        value={props.value}
        onChange={props.onChange}
        data={vm.suggestions}
        filter={({ options }: Parameters<OptionsFilter>[0]): ReturnType<OptionsFilter> => options}
        onOptionSubmit={props.onSearch}
        clearable
        clearButtonProps={{ "aria-label": "Clear search text" }}
      />
      <Button type="submit" size="md" color="blue.9" className="search-button">Search</Button>
    </form>
  );
}
