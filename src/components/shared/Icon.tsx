/* Renders a named SVG icon at the requested size. */

import type { JSX } from "react";

type IconName = "settings" | "search" | "bell" | "help" | "profile" | "filter" | "file" | "clock" | "arrow" | "eye" | "calendar";

type IconProps = { name: IconName; size?: number };

const paths: Record<IconName, JSX.Element> = {
  settings: <><path d="M10 3l.4-1h3.2l.6 2.4 2 .9 2.2-1.2 2.2 2.4-1.2 2.1.8 2 2.3.6v3.1l-2.4.6-.9 1.8 1.2 2.2-2.3 2.1-2.1-1.2-2 .8-.6 2.3h-3.1l-.6-2.4-2-.8-2.1 1.2-2.2-2.3 1.2-2.1-.8-2-2.3-.6v-3.1l2.4-.6.9-1.9-1.2-2.2 2.3-2.2L8 5.2l1.7-.8Z" transform="translate(1.2 .75) scale(.9)" /><circle cx="12" cy="12" r="3.2" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></>,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8M10 20h4" /></>,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.5 2.5 0 1 1 4 2c-1 .7-1.5 1.2-1.5 2.4M12 16.7h.01" /></>,
  profile: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="9" r="2.5" /><path d="M6.5 18a5.6 5.6 0 0 1 11 0" /></>,
  filter: <><path d="M4 6h16M4 12h16M4 18h16" /><path d="M8 4v4m8 2v4m-6 2v4" /></>,
  file: <><path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6" /></>,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  arrow: <path d="m9 6 6 6-6 6" />,
  eye: <><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" /><circle cx="12" cy="12" r="2.5" /></>,
  calendar: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4m8-4v4M4 10h16" /></>,
};

export function Icon({ name, size = 20 }: IconProps): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}
