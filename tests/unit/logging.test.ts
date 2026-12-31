import { describe, expect, it } from 'vitest';
import type { RowState } from '../../src/components/ExerciseRow';
import { describeLastTime, findLastTime, rowToSets, validateRow, type LastTime } from '../../src/utils/logEntry';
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

describe('per-set rows', () => {
  it('saves 27.5 / 32.5 / 37.5 as 3 rows with correct weights and set numbers', () => {
    const r = row({
      perSetLines: [
        { reps: '12', load: '27.5' },
        { reps: '12', load: '32.5' },
        { reps: '12', load: '37.5' },
      ],
    });
    const sets = rowToSets(r, session);
    expect(sets).toHaveLength(3);
    expect(sets.map((s) => s.set)).toEqual([1, 2, 3]);
    expect(sets.map((s) => s.load)).toEqual([27.5, 32.5, 37.5]);
    expect(sets.map((s) => s.value)).toEqual([12, 12, 12]);
    expect(sets[0]).toMatchObject({ exercise: 'Archer Cable Pull', category: 'Fast Tempo', syncedAt: 0 });
  });

  it('3×8 at 90 plus 1×5 at 100 saves as 4 rows', () => {
    const r = row({
      perSetLines: [
        { reps: '8', load: '90' },
        { reps: '8', load: '90' },
        { reps: '8', load: '90' },
        { reps: '5', load: '100' },
      ],
    });
    const sets = rowToSets(r, session);
    expect(sets).toHaveLength(4);
    expect(sets.map((s) => s.set)).toEqual([1, 2, 3, 4]);
    expect(sets.map((s) => ({ v: s.value, l: s.load }))).toEqual([
      { v: 8, l: 90 }, { v: 8, l: 90 }, { v: 8, l: 90 }, { v: 5, l: 100 },
    ]);
  });

  it('equal sets still save as before when no perSetLines', () => {
    const sets = rowToSets(row({ sets: '3', reps: '8', load: '90' }), session);
    expect(sets).toHaveLength(3);
    expect(sets.map((s) => s.set)).toEqual([1, 2, 3]);
    expect(sets.every((s) => s.value === 8 && s.load === 90)).toBe(true);
  });
});

describe('per-set last time', () => {
  it('shows each weight when loads vary', () => {
    const day = (set: number, load: number) =>
      makeSet({ exercise: 'Bench Press', date: '2026-12-28', set, value: 12, load });
    const last = findLastTime([day(1, 27.5), day(2, 32.5), day(3, 37.5)], 'Bench Press')!;
    expect(last.sets).toBe(3);
    expect(last.setLines).toEqual([
      { value: 12, load: 27.5 },
      { value: 12, load: 32.5 },
      { value: 12, load: 37.5 },
    ]);
    expect(describeLastTime(last)).toBe('12 reps at 27.5, 32.5, 37.5 lbs');
  });

  it('Repeat restores per-set lines via rowToSets', () => {
    const last: LastTime = {
      date: '2026-12-28', sets: 3, unit: 'reps', category: 'Fast Tempo',
      setLines: [{ value: 12, load: 27.5 }, { value: 12, load: 32.5 }, { value: 12, load: 37.5 }],
    };
    // simulate what repeatLast() builds
    const perSetLines = last.setLines!.map((s) => ({
      reps: s.value != null ? String(s.value) : '',
      load: s.load != null ? String(s.load) : '',
    }));
    const sets = rowToSets(row({ perSetLines }), session);
    expect(sets.map((s) => s.load)).toEqual([27.5, 32.5, 37.5]);
    expect(sets.map((s) => s.set)).toEqual([1, 2, 3]);
  });

  it('does not double-count old multi-card data with same weight', () => {
    const day = (set: number) => makeSet({ exercise: 'Bench Press', date: '2026-12-28', set, value: 8, load: 100 });
    const last = findLastTime([day(1), day(2), day(1), day(2)], 'Bench Press')!;
    expect(last.sets).toBe(2);
    expect(last.setLines).toBeUndefined();
    expect(describeLastTime(last)).toBe('2 × 8 reps, 100 lbs');
  });
});
