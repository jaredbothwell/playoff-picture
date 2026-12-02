export const TeamCellLayout = { Truncate: 'truncate', Wide: 'wide', Wrap: 'wrap' } as const;
export type TeamCellLayout = (typeof TeamCellLayout)[keyof typeof TeamCellLayout];
