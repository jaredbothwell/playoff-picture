export const StatTone = { Good: 'good', Bad: 'bad' } as const;
export type StatTone = (typeof StatTone)[keyof typeof StatTone];
