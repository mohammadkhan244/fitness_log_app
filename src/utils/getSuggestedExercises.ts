import type { Muscle, BodyMapData } from '../hooks/useBodyMap';
import { normalizeExerciseName } from './normalizeExerciseName';

/**
 * Up to `max` exercises for `muscle`, in this priority order:
 *   1. Exercises you've logged where it's the main muscle (most recent first)
 *   2. Exercises you've logged where it's a helping muscle
 *   3. Hardcoded fallback list
 *
 * Pass the strength or mobility BodyMapData — stretches never appear in
 * strength results because they live on separate maps.
 */
export function getSuggestedExercises(
  muscle: Muscle,
  data: BodyMapData,
  fallback: string[] = [],
  max = 4,
): string[] {
  const ordered = data.muscleExercisesOrdered.get(muscle);
  const result: string[] = [];
  const seen = new Set<string>();

  const add = (name: string) => {
    const key = normalizeExerciseName(name);
    if (!seen.has(key) && result.length < max) {
      seen.add(key);
      result.push(name);
    }
  };

  for (const ex of (ordered?.primary ?? [])) add(ex);
  for (const ex of (ordered?.secondary ?? [])) add(ex);
  for (const ex of fallback) add(ex);

  return result;
}
