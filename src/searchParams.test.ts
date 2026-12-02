import { describe, expect, it } from 'vitest';
import {
  h2hSearchSchema,
  powerSearchSchema,
  scoreboardSearchSchema,
  seasonSearchSchema,
} from './searchParams';

describe('search params', () => {
  it('reads numeric ids from the URL as strings and drops empty or invalid ones', () => {
    expect(seasonSearchSchema.parse({ team: 6 })).toEqual({ team: '6' });
    expect(seasonSearchSchema.parse({ team: '6' })).toEqual({ team: '6' });
    expect(seasonSearchSchema.parse({ team: '' }).team).toBeUndefined();
    expect(seasonSearchSchema.parse({ team: { nested: true } }).team).toBeUndefined();
    expect(seasonSearchSchema.parse({}).team).toBeUndefined();
  });

  it('accepts only a positive whole week', () => {
    expect(scoreboardSearchSchema.parse({ week: 5 }).week).toBe(5);
    expect(scoreboardSearchSchema.parse({ week: '5' }).week).toBe(5);
    for (const bad of [0, -1, 2.5, 'abc', null, undefined]) {
      expect(scoreboardSearchSchema.parse({ week: bad }).week).toBeUndefined();
    }
  });

  it('accepts only known power methods', () => {
    expect(powerSearchSchema.parse({ method: 'elo' }).method).toBe('elo');
    expect(powerSearchSchema.parse({ method: 'nonsense' }).method).toBeUndefined();
  });

  it('reads the head-to-head pair and the playoffs flag', () => {
    expect(h2hSearchSchema.parse({ a: 6, b: '2', playoffs: 'true' })).toEqual({
      a: '6',
      b: '2',
      playoffs: true,
    });
    expect(h2hSearchSchema.parse({ playoffs: false }).playoffs).toBeUndefined();
    expect(h2hSearchSchema.parse({ playoffs: true }).playoffs).toBe(true);
  });
});
