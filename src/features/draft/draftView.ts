export const DraftView = {
  Board: 'board',
  Grades: 'grades',
  Picks: 'picks',
  Capital: 'capital',
} as const;
export type DraftView = (typeof DraftView)[keyof typeof DraftView];

export const viewLabels: Readonly<Record<DraftView, string>> = {
  [DraftView.Board]: 'Board',
  [DraftView.Grades]: 'Grades',
  [DraftView.Picks]: 'Picks',
  [DraftView.Capital]: 'Draft capital',
};
