/* Shares accessible control queries and interactions across search component tests. */

import { fireEvent, screen } from "@testing-library/react";

export function searchInput(): HTMLElement {
  return screen.getByLabelText("Search articles", { selector: "input" });
}

export async function clickRetry(): Promise<void> {
  fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
}
