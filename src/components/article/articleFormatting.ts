/* Defines the paragraph separator and formats article dates and view counts. */

export const ARTICLE_PARAGRAPH_SEPARATOR: string = "\n\n";

const ARTICLE_LOCALE: string = "en-US";

const dateFormatter: Intl.DateTimeFormat = new Intl.DateTimeFormat(ARTICLE_LOCALE, {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

const viewCountFormatter: Intl.NumberFormat = new Intl.NumberFormat(ARTICLE_LOCALE);

export function formatViewCount(value: number): string {
  return viewCountFormatter.format(value);
}

export function formatDate(value: string): string {
  return dateFormatter.format(new Date(value));
}
