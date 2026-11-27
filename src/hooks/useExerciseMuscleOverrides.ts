import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import type { ExerciseMuscleOverride } from '../types';
import { normalizeExerciseName } from '../utils/normalizeExerciseName';

export function useExerciseMuscleOverrides() {
  const overrides = useLiveQuery(() => db.exerciseMuscleOverrides.toArray(), []) ?? [];
  const overrideMap = new Map(overrides.map((o) => [o.normalizedName, o]));

  async function addOverride(
    data: Omit<ExerciseMuscleOverride, 'id' | 'normalizedName' | 'createdAt'>,
  ): Promise<void> {
    await db.exerciseMuscleOverrides.put({
      ...data,
      normalizedName: normalizeExerciseName(data.displayName),
      createdAt: new Date().toISOString(),
    });
  }

  async function removeOverride(id: number): Promise<void> {
    await db.exerciseMuscleOverrides.delete(id);
  }

  return { overrides, overrideMap, addOverride, removeOverride };
}
