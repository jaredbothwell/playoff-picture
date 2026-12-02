import { describe, expect, it } from 'vitest';
import { balancedColumns } from './statGridColumns';

describe('balancedColumns', () => {
  it('keeps a short row of stats on one line when it fits', () => {
    expect(balancedColumns(7, 8)).toBe(7);
  });

  it('splits a long row into even rows instead of leaving one stat alone', () => {
    expect(balancedColumns(10, 8)).toBe(5);
    expect(balancedColumns(10, 6)).toBe(5);
  });

  it('never exceeds the column limit and falls back to even rows when narrow', () => {
    expect(balancedColumns(10, 4)).toBe(2);
    expect(balancedColumns(7, 4)).toBe(4);
    expect(balancedColumns(3, 8)).toBe(3);
  });
});
