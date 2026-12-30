import type { Muscle } from '../hooks/useBodyMap';
import type { MovementPattern } from '../types';
import { normalizeExerciseName } from './normalizeExerciseName';
import { findMuscleOverride, saveMuscleOverride } from '../hooks/useExerciseMuscleOverrides';
import { SUGGESTED_OVERRIDES } from '../data/suggestedMuscleOverrides';

/**
 * Returns true when this exercise already has a saved mapping (yours or built-in).
 * Used to decide whether to ask for a movement pattern on a new name.
 */
export async function isKnownExercise(exerciseName: string): Promise<boolean> {
  const override = await findMuscleOverride(exerciseName);
  if (override) return true;
  return !!SUGGESTED_OVERRIDES[normalizeExerciseName(exerciseName)];
}

/**
 * Add `muscle` to an exercise's mapping without touching its other muscles or
 * movement pattern. For a brand-new exercise name, `newPattern` is used.
 * Never logs a workout or writes to Notion.
 */
export async function addExerciseToMuscle(
  exerciseName: string,
  muscle: Muscle,
  role: 'primary' | 'secondary',
  newPattern: MovementPattern = 'other',
): Promise<void> {
  const normalized = normalizeExerciseName(exerciseName);
  const existing = await findMuscleOverride(exerciseName);
  const seed = existing ? null : SUGGESTED_OVERRIDES[normalized];

  const primary = new Set<Muscle>(
    (existing?.primaryMuscles ?? seed?.primaryMuscles ?? []) as Muscle[],
  );
  const secondary = new Set<Muscle>(
    (existing?.secondaryMuscles ?? seed?.secondaryMuscles ?? []) as Muscle[],
  );
  const existingPattern: MovementPattern | undefined =
    existing?.movementPattern ?? seed?.movementPattern;

  if (role === 'primary') {
    primary.add(muscle);
    secondary.delete(muscle);
  } else {
    secondary.add(muscle);
    primary.delete(muscle);
  }

  await saveMuscleOverride({
    displayName: existing?.displayName ?? exerciseName,
    primaryMuscles: Array.from(primary),
    secondaryMuscles: Array.from(secondary),
    movementPattern: existingPattern ?? newPattern,
  });
}
