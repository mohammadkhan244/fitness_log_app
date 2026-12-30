import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import type { ExerciseMuscleOverride } from '../types';
import { normalizeExerciseName } from '../utils/normalizeExerciseName';

type OverrideInput = Omit<ExerciseMuscleOverride, 'id' | 'normalizedName' | 'createdAt'>;

/**
 * Your saved mapping for an exercise. Compares display names rather than the
 * stored key, so rows saved under older normalizing rules are still found.
 */
export async function findMuscleOverride(exercise: string): Promise<ExerciseMuscleOverride | undefined> {
  const key = normalizeExerciseName(exercise);
  return (await db.exerciseMuscleOverrides.toArray())
    .filter((o) => normalizeExerciseName(o.displayName) === key)
    .at(-1);
}

/** Create or replace the mapping for an exercise. */
export async function saveMuscleOverride(data: OverrideInput): Promise<void> {
  const normalizedName = normalizeExerciseName(data.displayName);
  await db.transaction('rw', db.exerciseMuscleOverrides, async () => {
    // One mapping per exercise, so reuse the existing row's id when remapping.
    const existing = await findMuscleOverride(data.displayName);
    await db.exerciseMuscleOverrides.put({
      ...data,
      ...(existing && { id: existing.id }),
      normalizedName,
      createdAt: new Date().toISOString(),
    });
  });
}

export function useExerciseMuscleOverrides() {
  const overrides = useLiveQuery(() => db.exerciseMuscleOverrides.toArray(), []) ?? [];

  async function removeOverride(id: number): Promise<void> {
    await db.exerciseMuscleOverrides.delete(id);
  }

  return { overrides, removeOverride };
}
