import { describe, expect, it } from 'vitest';
import { maximizeAssignment } from './assignment';

const solve = (values: (number | null)[][]) =>
  maximizeAssignment(values.length, values[0]?.length ?? 0, (s, p) => values[s]?.[p] ?? null);

const total = (values: (number | null)[][], assignment: (number | null)[]) =>
  assignment.reduce<number>((sum, p, s) => sum + (p === null ? 0 : (values[s]?.[p] ?? 0)), 0);

describe('maximizeAssignment', () => {
  it('beats the greedy choice when the best player is needed elsewhere', () => {
    const values = [
      [10, 9],
      [10, 1],
    ];
    expect(total(values, solve(values))).toBe(19);
  });

  it('leaves a slot empty when nobody is eligible for it', () => {
    const values = [
      [5, 4],
      [null, null],
    ];
    const assignment = solve(values);
    expect(assignment[1]).toBeNull();
    expect(assignment[0]).toBe(0);
  });

  it('handles more slots than players', () => {
    const values: (number | null)[][] = [[7], [3], [9]];
    const assignment = solve(values);
    expect(assignment.filter((p) => p !== null)).toHaveLength(1);
    expect(total(values, assignment)).toBe(9);
  });

  it('assigns each player at most once', () => {
    const values = [
      [8, 7, 6],
      [8, 7, 6],
      [8, 7, 6],
    ];
    const assignment = solve(values);
    expect(new Set(assignment).size).toBe(3);
    expect(total(values, assignment)).toBe(21);
  });
});
