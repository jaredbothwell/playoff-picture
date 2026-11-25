import { describe, expect, it } from 'vitest';
import { seedOdds, seedShare } from './format';

const range = (best: number, worst: number) => ({ best, worst, exact: true });

describe('seedOdds', () => {
  it('shows 100% only when every possible seed is inside the span', () => {
    expect(seedOdds(1, range(1, 2), 1, 2)).toBe('100%');
    expect(seedOdds(1, range(1, 3), 1, 2)).toBe('>99.9%');
  });

  it('shows 0% only when no possible seed is inside the span', () => {
    expect(seedOdds(0, range(7, 10), 1, 6)).toBe('0%');
    expect(seedOdds(0, range(3, 10), 1, 2)).toBe('0%');
    expect(seedOdds(0, range(1, 3), 3, 3)).toBe('<0.1%');
  });

  it('shows ordinary odds unchanged', () => {
    expect(seedOdds(0.423, range(1, 10), 1, 6)).toBe('42.3%');
  });

  it('treats a league without byes as no bye chance', () => {
    expect(seedOdds(0, range(1, 3), 1, 0)).toBe('0%');
  });
});

describe('seedShare', () => {
  it('only labels a seed 100 when it is the only possible seed', () => {
    expect(seedShare(1, range(1, 1), 1)).toBe('100');
    expect(seedShare(0.9995, range(1, 3), 1)).toBe('>99');
    expect(seedShare(0.284, range(1, 10), 5)).toBe('28');
  });
});
