export const BadgeTone = {
  Good: 'good',
  Neutral: 'neutral',
  Warn: 'warn',
  Muted: 'muted',
} as const;
export type BadgeTone = (typeof BadgeTone)[keyof typeof BadgeTone];
