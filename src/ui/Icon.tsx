const paths = {
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'M6 6l12 12M18 6L6 18',
  settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M6 15v4',
  transactions: 'M7 7h11l-3-3M17 17H6l3 3M4 12h16',
  draft: 'M4 5h4v14H4zM10 5h4v10h-4zM16 5h4v6h-4z',
  trophy: 'M8 4h8v5a4 4 0 01-8 0V4zM8 6H5v1a3 3 0 003 3M16 6h3v1a3 3 0 01-3 3M12 13v4M9 20h6',
  history: 'M4 12a8 8 0 108-8 8 8 0 00-6 2.7M4 4v4h4M12 8v4l3 2',
  sidebar: 'M4 5h16v14H4zM9 5v14',
  playoffs: 'M4 6h6v4H4zM4 14h6v4H4zM10 8h3v8h-3M13 12h3M16 10h4v4h-4z',
  overview: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  teams: 'M9 11a3 3 0 100-6 3 3 0 000 6zM3 20a6 6 0 0112 0M16 11a2.5 2.5 0 100-5M17 14a5 5 0 014 6',
  h2h: 'M7 7h11l-3-3M17 17H6l3 3',
  lineups: 'M4 6h16M4 12h10M4 18h13M18 12l2 2 3-4',
  power: 'M5 20V11M12 20V4M19 20v-6',
  scoreboard: 'M4 5h16v14H4zM12 5v14M4 12h16',
  schedule: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4',
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, size = 18 }: { readonly name: IconName; readonly size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={paths[name]} />
    </svg>
  );
}
