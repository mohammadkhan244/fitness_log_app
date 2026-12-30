import type { Category, Equipment, ExerciseSet, JointType, Side, Unit } from '../types';
import { unitLabel } from '../constants';
import { normalizeExerciseName } from './normalizeExerciseName';
import type { RowState } from '../components/ExerciseRow';
import type { SessionValues } from '../components/SessionHeader';

export type RowErrors = Partial<Record<'exercise' | 'category' | 'reps' | 'sets' | 'rpe', string>>;

const MAX_SETS = 50;

export function isBlankRow(r: RowState): boolean {
  return !r.exercise.trim() && !r.reps && !r.load && !r.notes.trim();
}

export function validateRow(r: RowState): RowErrors {
  const errors: RowErrors = {};
  if (!r.exercise.trim()) errors.exercise = 'Name the exercise, or remove this card.';
  if (!r.category) errors.category = 'Pick a category so this counts toward your capabilities.';
  if (r.reps && !(Number(r.reps) >= 0)) errors.reps = 'Use a number, 0 or higher.';
  if (r.sets && !(Number.isInteger(Number(r.sets)) && Number(r.sets) >= 1 && Number(r.sets) <= MAX_SETS)) {
    errors.sets = `Use a whole number from 1 to ${MAX_SETS}.`;
  }
  if (r.rpe && !(Number(r.rpe) >= 1 && Number(r.rpe) <= 10)) errors.rpe = 'RPE runs from 1 to 10.';
  return errors;
}

/** One database row per set. */
export function rowToSets(r: RowState, session: SessionValues): Omit<ExerciseSet, 'id'>[] {
  const isometric = r.category === 'Overcoming Isometric';
  return Array.from({ length: Number(r.sets) || 1 }, (_, i) => ({
    date: session.date,
    week: session.week ? Number(session.week) : undefined,
    domain: session.domain,
    dayStatus: session.dayStatus,
    cause: session.dayStatus && session.dayStatus !== 'Full' ? session.cause : undefined,
    clientId: crypto.randomUUID(),
    syncedAt: 0,
    source: 'local' as const,
    exercise: r.exercise.trim(),
    category: r.category as Category,
    equipment: (r.equipment || undefined) as Equipment | undefined,
    set: i + 1,
    value: r.reps ? Number(r.reps) : undefined,
    unit: r.unit as Unit,
    load: r.load ? Number(r.load) : undefined,
    jointAngle: isometric && r.jointAngle ? Number(r.jointAngle) : undefined,
    joint: isometric && r.joint ? (r.joint as JointType) : undefined,
    side: r.side ? (r.side as Side) : undefined,
    rpe: r.rpe ? Number(r.rpe) : undefined,
    notes: r.notes.trim() || undefined,
  }));
}

export interface LastTime {
  date: string;
  sets: number;
  value?: number;
  unit?: Unit;
  load?: number;
  category: Category;
  equipment?: Equipment;
}

/** What you did the last time you logged this exercise, if ever. */
export function findLastTime(all: ExerciseSet[], exercise: string): LastTime | null {
  const key = normalizeExerciseName(exercise);
  if (!key) return null;
  const matches = all.filter((s) => s.exercise && normalizeExerciseName(s.exercise) === key);
  if (matches.length === 0) return null;
  const date = matches.reduce((d, s) => (s.date > d ? s.date : d), '');
  const day = matches.filter((s) => s.date === date);
  const ref = day[0];
  const same = day.filter((s) => s.value === ref.value && s.unit === ref.unit && s.load === ref.load);
  return {
    date,
    // Set numbers restart per card, so the highest one is the set count.
    sets: Math.max(1, ...same.map((s) => s.set ?? 1)),
    value: ref.value,
    unit: ref.unit,
    load: ref.load,
    category: ref.category,
    equipment: ref.equipment,
  };
}

export function describeLastTime(l: LastTime): string {
  const amount = l.value != null ? `${l.sets} × ${l.value} ${unitLabel(l.unit)}`.trim() : `${l.sets} set${l.sets === 1 ? '' : 's'}`;
  return l.load != null ? `${amount}, ${l.load} lbs` : amount;
}

export function formatDay(date: string): string {
  return new Date(date + 'T12:00:00').toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric',
  });
}
