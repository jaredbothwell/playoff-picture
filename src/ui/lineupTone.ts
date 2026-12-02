export const LineupTone = { In: 'in', Out: 'out' } as const;
export type LineupTone = (typeof LineupTone)[keyof typeof LineupTone];
