export const NameMode = { Team: 'team', Owner: 'owner' } as const;
export type NameMode = (typeof NameMode)[keyof typeof NameMode];

export const ThemeMode = { Auto: 'auto', Light: 'light', Dark: 'dark' } as const;
export type ThemeMode = (typeof ThemeMode)[keyof typeof ThemeMode];

export function applyTheme(mode: ThemeMode): void {
  const root = document.documentElement;
  if (mode === ThemeMode.Auto) delete root.dataset.theme;
  else root.dataset.theme = mode;
}
