import { createTheme, type MantineThemeOverride } from "@mantine/core";

const fontFamily: string = '"Segoe UI", system-ui, sans-serif';

export const theme: MantineThemeOverride = createTheme({
  fontFamily,
  headings: { fontFamily },
  primaryColor: "blue",
  primaryShade: 7,
  defaultRadius: "sm",
});
