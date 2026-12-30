import { describe, expect, it } from 'vitest';
import baseline from '../fixtures/heatMapBaseline.json';
import { db } from '../../src/db/schema';
import { computeBodyMap, describeMapping, mapExerciseToMuscles, MUSCLE_LIST, type BodyMapData } from '../../src/hooks/useBodyMap';
import { saveMuscleOverride } from '../../src/hooks/useExerciseMuscleOverrides';
import type { ExerciseSet } from '../../src/types';
import { makeSet } from '../helpers';

const SHAPES = { reps: { unit: 'reps' }, timed: { unit: 'seconds' }, timedWithWeight: { unit: 'seconds', load: 20 } } as const;
const plain = (d: BodyMapData) => Object.fromEntries([...d.muscleSets].sort());
const map = async (...sets: Partial<ExerciseSet>[]) =>
  computeBodyMap(sets.map((s) => makeSet(s)) as ExerciseSet[], await db.exerciseAliases.toArray(), await db.exerciseMuscleOverrides.toArray());

// Recorded from the live app on 2026-12-30. If a mapping change is intentional,
// update tests/fixtures/heatMapBaseline.json in the same commit.
describe('every exercise already logged keeps its place on both maps', () => {
  it.each(Object.entries(baseline))('%s', async (exercise, expected) => {
    for (const [shape, patch] of Object.entries(SHAPES)) {
      const r = await map({ exercise, category: 'General', ...patch });
      expect({ strength: plain(r.strength), mobility: plain(r.mobility) }, shape).toEqual(expected[shape as keyof typeof expected]);
    }
  });
});

describe('new exercises', () => {
  const name = 'Zorbo flap';

  it('are listed as unmapped, never silently dropped', async () => {
    const r = await map({ exercise: name }, { exercise: name });
    expect(r.strength.unmapped).toEqual([{ name, sets: 2 }]);
    expect(describeMapping(name, []).source).toBe('none');
  });

  it('count on the strength map once you choose muscles, past sets included', async () => {
    await saveMuscleOverride({ displayName: name, primaryMuscles: ['Lats'], secondaryMuscles: ['Biceps'], movementPattern: 'pull' });
    const r = await map({ exercise: name }, { exercise: 'zorbo flaps' });
    expect(plain(r.strength)).toEqual({ Biceps: 1, Lats: 2 });
    expect(r.strength.unmapped).toEqual([]);
  });

  it('go to the mobility map when marked mobility or stretching', async () => {
    for (const movementPattern of ['mobility', 'stretching'] as const) {
      await saveMuscleOverride({ displayName: name, primaryMuscles: ['Hamstrings'], secondaryMuscles: [], movementPattern });
      const r = await map({ exercise: name });
      expect(plain(r.mobility)).toEqual({ Hamstrings: 1 });
      expect(plain(r.strength)).toEqual({});
    }
  });

  it('can be remapped without an error, replacing the first choice', async () => {
    const base = { displayName: name, secondaryMuscles: [], movementPattern: 'pull' as const };
    await saveMuscleOverride({ ...base, primaryMuscles: ['Lats'] });
    await saveMuscleOverride({ ...base, displayName: 'Zorbo-Flaps', primaryMuscles: ['Chest'] });
    expect(await db.exerciseMuscleOverrides.count()).toBe(1);
    expect(plain((await map({ exercise: name })).strength)).toEqual({ Chest: 1 });
  });

  it('are guessed from whole words only', () => {
    expect(mapExerciseToMuscles('Bicycle crunch')).toEqual(['Core']); // not "run"
    expect(mapExerciseToMuscles('Medicine ball throw')).toEqual([]); // not "row"
    expect(mapExerciseToMuscles('Band pullups')).toContain('Lats');
  });
});

it('your own mapping beats the built-in one', async () => {
  await saveMuscleOverride({ displayName: 'Pullups', primaryMuscles: ['Forearms'], secondaryMuscles: [], movementPattern: 'pull' });
  expect(plain((await map({ exercise: 'Pull-ups' })).strength)).toEqual({ Forearms: 1 });
});

it('a mapping saved by an older version still applies', async () => {
  await db.exerciseMuscleOverrides.add({
    normalizedName: 'pullups', displayName: 'Pull-ups', primaryMuscles: ['Forearms'], secondaryMuscles: [],
    movementPattern: 'pull', createdAt: '2026-11-27',
  });
  expect(plain((await map({ exercise: 'Pullups' })).strength)).toEqual({ Forearms: 1 });
});

it('cardio and overcoming isometrics count as strength even when timed', async () => {
  const r = await map({ exercise: 'Run', category: 'Cardio', unit: 'minutes' }, { exercise: 'Wall push', category: 'Overcoming Isometric', unit: 'seconds' });
  expect(plain(r.mobility)).toEqual({});
  expect(r.strength.muscleSets.get('Quads')).toBe(1);
  expect(r.strength.muscleSets.get('Chest')).toBe(1);
});

it('only uses muscles the map can draw', () => {
  for (const shapes of Object.values(baseline)) for (const { strength, mobility } of Object.values(shapes)) {
    for (const m of [...Object.keys(strength), ...Object.keys(mobility)]) expect(MUSCLE_LIST).toContain(m);
  }
});
