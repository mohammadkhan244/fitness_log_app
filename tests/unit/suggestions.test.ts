import { describe, expect, it } from 'vitest';
import { computeBodyMap } from '../../src/hooks/useBodyMap';
import { db } from '../../src/db/schema';
import { saveMuscleOverride } from '../../src/hooks/useExerciseMuscleOverrides';
import { findMuscleOverride } from '../../src/hooks/useExerciseMuscleOverrides';
import { getSuggestedExercises } from '../../src/utils/getSuggestedExercises';
import { addExerciseToMuscle } from '../../src/utils/addExerciseToMuscle';
import { MUSCLE_META } from '../../src/config/muscleMetadata';
import { makeSet } from '../helpers';
import type { ExerciseSet } from '../../src/types';

const map = async (...sets: Partial<ExerciseSet>[]) =>
  computeBodyMap(
    sets.map((s) => makeSet(s)) as ExerciseSet[],
    await db.exerciseAliases.toArray(),
    await db.exerciseMuscleOverrides.toArray(),
  );

// ── 1. A logged Archer Cable Pull shows up in Rear Delts suggestions ──────────

it('a logged Archer Cable Pull shows up first in Rear Delts suggestions', async () => {
  await saveMuscleOverride({
    displayName: 'Archer Cable Pull',
    primaryMuscles: ['Rear Delts'],
    secondaryMuscles: ['Upper Back'],
    movementPattern: 'pull',
  });

  const { strength } = await map({ exercise: 'Archer Cable Pull', unit: 'reps' });
  const suggestions = getSuggestedExercises(
    'Rear Delts',
    strength,
    MUSCLE_META['Rear Delts'].exercises,
  );

  expect(suggestions[0]).toBe('Archer Cable Pull');
});

it('most recent logged exercises appear before older ones', async () => {
  await saveMuscleOverride({
    displayName: 'Face Pull',
    primaryMuscles: ['Rear Delts'],
    secondaryMuscles: [],
    movementPattern: 'pull',
  });
  await saveMuscleOverride({
    displayName: 'Archer Cable Pull',
    primaryMuscles: ['Rear Delts'],
    secondaryMuscles: [],
    movementPattern: 'pull',
  });

  // Face Pull logged on an older date, Archer Cable Pull on a newer date
  const sets = [
    makeSet({ exercise: 'Face Pull', date: '2026-10-01', unit: 'reps' }),
    makeSet({ exercise: 'Archer Cable Pull', date: '2026-11-01', unit: 'reps' }),
  ] as ExerciseSet[];
  const overrides = await db.exerciseMuscleOverrides.toArray();
  const { strength } = computeBodyMap(sets, [], overrides);

  const suggestions = getSuggestedExercises('Rear Delts', strength, []);
  expect(suggestions[0]).toBe('Archer Cable Pull');
  expect(suggestions[1]).toBe('Face Pull');
});

// ── 2. Adding a muscle keeps the old ones ─────────────────────────────────────

describe('adding a muscle keeps the old ones', () => {
  it('preserves primary muscles, secondary muscles, and movement pattern', async () => {
    await saveMuscleOverride({
      displayName: 'Pull-ups',
      primaryMuscles: ['Lats', 'Biceps'],
      secondaryMuscles: ['Forearms'],
      movementPattern: 'pull',
    });

    await addExerciseToMuscle('Pull-ups', 'Rear Delts', 'secondary');

    const saved = await findMuscleOverride('Pull-ups');
    expect(saved?.primaryMuscles).toEqual(expect.arrayContaining(['Lats', 'Biceps']));
    expect(saved?.secondaryMuscles).toEqual(expect.arrayContaining(['Forearms', 'Rear Delts']));
    expect(saved?.movementPattern).toBe('pull');
  });

  it('adding as primary removes the muscle from secondary if it was there', async () => {
    await saveMuscleOverride({
      displayName: 'Pull-ups',
      primaryMuscles: ['Lats'],
      secondaryMuscles: ['Rear Delts'],
      movementPattern: 'pull',
    });

    await addExerciseToMuscle('Pull-ups', 'Rear Delts', 'primary');

    const saved = await findMuscleOverride('Pull-ups');
    expect(saved?.primaryMuscles).toContain('Rear Delts');
    expect(saved?.secondaryMuscles).not.toContain('Rear Delts');
  });

  it('works for a brand-new exercise name', async () => {
    await addExerciseToMuscle('Zorbo flap', 'Rear Delts', 'primary', 'pull');

    const saved = await findMuscleOverride('Zorbo flap');
    expect(saved?.primaryMuscles).toContain('Rear Delts');
    expect(saved?.movementPattern).toBe('pull');
  });
});

// ── 3. A muscle with no history still shows the default list ──────────────────

it('a muscle with no history returns the default fallback list', () => {
  const { strength } = computeBodyMap([], [], []);
  const fallback = MUSCLE_META['Rear Delts'].exercises;
  const suggestions = getSuggestedExercises('Rear Delts', strength, fallback);
  // No history → result is a subset of fallback, up to 4
  expect(suggestions).toEqual(fallback.slice(0, 4));
});

it('logged exercises appear before fallback entries', async () => {
  await saveMuscleOverride({
    displayName: 'Archer Cable Pull',
    primaryMuscles: ['Rear Delts'],
    secondaryMuscles: [],
    movementPattern: 'pull',
  });

  const { strength } = await map({ exercise: 'Archer Cable Pull', unit: 'reps' });
  const fallback = MUSCLE_META['Rear Delts'].exercises;
  const suggestions = getSuggestedExercises('Rear Delts', strength, fallback);

  expect(suggestions[0]).toBe('Archer Cable Pull');
  // The fallback names should still fill remaining slots
  expect(suggestions.length).toBeGreaterThan(1);
});

// ── 4. Stretches stay out of strength ─────────────────────────────────────────

it('stretches stay out of strength suggestions', async () => {
  await saveMuscleOverride({
    displayName: 'Couch stretch',
    primaryMuscles: ['Hip Flexors', 'Quads'],
    secondaryMuscles: [],
    movementPattern: 'stretching',
  });

  // Logged timed/no-load → goes to mobility map, not strength
  const { strength } = await map({ exercise: 'Couch stretch', unit: 'seconds' });

  const suggestions = getSuggestedExercises('Hip Flexors', strength, []);
  expect(suggestions).not.toContain('Couch stretch');
});

it('a mobility exercise does appear on the mobility map', async () => {
  await saveMuscleOverride({
    displayName: 'Couch stretch',
    primaryMuscles: ['Hip Flexors', 'Quads'],
    secondaryMuscles: [],
    movementPattern: 'stretching',
  });

  const { mobility } = await map({ exercise: 'Couch stretch', unit: 'seconds' });
  const suggestions = getSuggestedExercises('Hip Flexors', mobility, []);
  expect(suggestions).toContain('Couch stretch');
});
