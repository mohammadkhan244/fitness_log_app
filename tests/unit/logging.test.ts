import { describe, expect, it } from 'vitest';
import type { RowState } from '../../src/components/ExerciseRow';
import { describeLastTime, findLastTime, rowToSets, validateRow } from '../../src/utils/logEntry';
import { makeSet } from '../helpers';

const row = (patch: Partial<RowState> = {}): RowState => ({
  key: 'k', exercise: 'Archer Cable Pull', category: 'Fast Tempo', equipment: 'Machine/Cable', sets: '3', reps: '8',
  unit: 'reps', load: '40', jointAngle: '', joint: '', side: '', rpe: '', notes: '', ...patch,
});
const session = { date: '2026-12-30', week: '80', domain: 'Gym' as const, dayStatus: 'Full' as const, cause: 'Work' as const };

it('writes one row per set, waiting to sync', () => {
  const sets = rowToSets(row({ exercise: '  Archer Cable Pull ' }), session);
  expect(sets.map((s) => s.set)).toEqual([1, 2, 3]);
  expect(new Set(sets.map((s) => s.clientId)).size).toBe(3);
  expect(sets[0]).toMatchObject({
    exercise: 'Archer Cable Pull', category: 'Fast Tempo', value: 8, unit: 'reps', load: 40,
    week: 80, date: '2026-12-30', syncedAt: 0, domain: 'Gym', dayStatus: 'Full',
  });
  expect(sets[0].cause).toBeUndefined(); // a full day has no cause
});

it('keeps a value of zero and drops a stale joint angle', () => {
  const [s] = rowToSets(row({ sets: '', reps: '0', jointAngle: '90', joint: 'Elbow' }), session);
  expect(s.value).toBe(0);
  expect(s.jointAngle).toBeUndefined();
});

describe('validation', () => {
  it('accepts a normal row', () => expect(validateRow(row())).toEqual({}));
  it.each([
    [{ exercise: ' ' }, 'exercise'], [{ category: '' as const }, 'category'], [{ reps: '-1' }, 'reps'],
    [{ sets: '0' }, 'sets'], [{ sets: '2.5' }, 'sets'], [{ sets: '500' }, 'sets'], [{ rpe: '11' }, 'rpe'],
  ])('rejects %o', (patch, field) => expect(validateRow(row(patch))).toHaveProperty(field));
});

describe('last time', () => {
  it('finds the most recent day, whatever the spelling, and does not double-count sets', () => {
    const day = (set: number) => makeSet({ exercise: 'Pull-ups', date: '2026-12-28', set, value: 6, load: 20 });
    const last = findLastTime([makeSet({ exercise: 'Pullups', date: '2026-01-01' }), day(1), day(2), day(1), day(2)], 'pull ups')!;
    expect(last.date).toBe('2026-12-28');
    expect(describeLastTime(last)).toBe('2 × 6 reps, 20 lbs');
  });
  it('handles old rows without numbers', () => {
    const last = findLastTime([makeSet({ value: undefined, unit: undefined, set: undefined })], 'Pull-ups')!;
    expect(describeLastTime(last)).toBe('1 set');
  });
  it('returns nothing for a new exercise', () => expect(findLastTime([makeSet()], 'Something else')).toBeNull());
});
