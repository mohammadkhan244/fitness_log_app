import type { MovementPattern } from '../types';
import type { Muscle } from '../hooks/useBodyMap';

interface SuggestedOverride {
  primaryMuscles: Muscle[];
  secondaryMuscles: Muscle[];
  movementPattern: MovementPattern;
}

// Keys are the normalized exercise name (output of normalizeExerciseName).
// These pre-fill the editor when a user opens an unmapped exercise — they are
// never applied silently; the user must review and save.
export const SUGGESTED_OVERRIDES: Record<string, SuggestedOverride> = {
  archercablepull: {
    primaryMuscles: ['Lats', 'Rear Delts', 'Upper Back', 'Core'],
    secondaryMuscles: ['Biceps', 'Forearms'],
    movementPattern: 'pull',
  },
};
