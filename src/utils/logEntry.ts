import type { Category, Equipment, ExerciseSet, JointType, Side, Unit } from '../types';
import { unitLabel } from '../constants';
import { normalizeExerciseName } from './normalizeExerciseName';
import type { RowState } from '../components/ExerciseRow';
import type { SessionValues } from '../components/SessionHeader';

export type RowErrors = Partial<Record<'exercise' | 'category' | 'reps' | 'sets' | 'rpe', string>>;

const MAX_SETS = 50;

export function isBlankRow(r: RowState): boolean {
  if (r.perSetLines && r.perSetLines.length > 0) {
    return !r.exercise.trim() && !r.notes.trim() && r.perSetLines.every((l) => !l.reps && !l.load);
  }
  return !r.exercise.trim() && !r.reps && !r.load && !r.notes.trim();
}

export function validateRow(r: RowState): RowErrors {
  const errors: RowErrors = {};
  if (!r.exercise.trim()) errors.exercise = 'Name the exercise, or remove this card.';
  if (!r.category) errors.category = 'Pick a category so this counts toward your capabilities.';
  if (r.perSetLines) {
    const badReps = r.perSetLines.some((l) => l.reps && !(Number(l.reps) >= 0));
    if (badReps) errors.reps = 'Use a number, 0 or higher.';
  } else {
    if (r.reps && !(Number(r.reps) >= 0)) errors.reps = 'Use a number, 0 or higher.';
    if (r.sets && !(Number.isInteger(Number(r.sets)) && Number(r.sets) >= 1 && Number(r.sets) <= MAX_SETS)) {
      errors.sets = `Use a whole number from 1 to ${MAX_SETS}.`;
    }
  }
  if (r.rpe && !(Number(r.rpe) >= 1 && Number(r.rpe) <= 10)) errors.rpe = 'RPE runs from 1 to 10.';
  return errors;
}

/** One database row per set. */
export function rowToSets(r: RowState, session: SessionValues): Omit<ExerciseSet, 'id'>[] {
  const isometric = r.category === 'Overcoming Isometric';
  const base = {
    date: session.date,
    week: session.week ? Number(session.week) : undefined,
    domain: session.domain,
    dayStatus: session.dayStatus,
    cause: session.dayStatus && session.dayStatus !== 'Full' ? session.cause : undefined,
    syncedAt: 0 as const,
    source: 'local' as const,
    exercise: r.exercise.trim(),
    category: r.category as Category,
    equipment: (r.equipment || undefined) as Equipment | undefined,
    unit: r.unit as Unit,
    jointAngle: isometric && r.jointAngle ? Number(r.jointAngle) : undefined,
    joint: isometric && r.joint ? (r.joint as JointType) : undefined,
    side: r.side ? (r.side as Side) : undefined,
    rpe: r.rpe ? Number(r.rpe) : undefined,
    notes: r.notes.trim() || undefined,
  };

  if (r.perSetLines && r.perSetLines.length > 0) {
    return r.perSetLines.map((line, i) => ({
      ...base,
      clientId: crypto.randomUUID(),
      set: i + 1,
      value: line.reps ? Number(line.reps) : undefined,
      load: line.load ? Number(line.load) : undefined,
    }));
  }

  return Array.from({ length: Number(r.sets) || 1 }, (_, i) => ({
    ...base,
    clientId: crypto.randomUUID(),
    set: i + 1,
    value: r.reps ? Number(r.reps) : undefined,
    load: r.load ? Number(r.load) : undefined,
  }));
}

export interface SetLine {
  value?: number;
  load?: number;
}

export interface LastTime {
  date: string;
  sets: number;
  value?: number;    // set only when all sets share the same value
  unit?: Unit;
  load?: number;     // set only when all sets share the same load
  category: Category;
  equipment?: Equipment;
  /** Present when sets differ in value or load. Each entry is one set in order. */
  setLines?: SetLine[];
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

  const setLines = buildSetLines(day);
  const allSameVal = setLines.every((l) => l.value === setLines[0].value);
  const allSameLoad = setLines.every((l) => l.load === setLines[0].load);
  const uniform = allSameVal && allSameLoad;

  return {
    date,
    sets: setLines.length,
    value: allSameVal ? ref.value : undefined,
    unit: ref.unit,
    load: allSameLoad ? ref.load : undefined,
    category: ref.category,
    equipment: ref.equipment,
    setLines: uniform ? undefined : setLines,
  };
}

/**
 * Reconstruct per-set lines from one day's raw data.
 *
 * Old format: several cards for one exercise, set numbers restart at 1.
 * New format: one card, set numbers 1 2 3… each appearing once.
 */
function buildSetLines(day: ExerciseSet[]): SetLine[] {
  const setNums = day.map((s) => s.set ?? 1);
  const hasUniqueSetNumbers = new Set(setNums).size === setNums.length;

  if (hasUniqueSetNumbers) {
    // New single-card format: use set order.
    return [...day]
      .sort((a, b) => (a.set ?? 1) - (b.set ?? 1))
      .map((s) => ({ value: s.value, load: s.load }));
  }

  // Old multi-card format: set numbers restart per card.
  const ref = day[0];
  const same = day.filter(
    (s) => s.value === ref.value && s.unit === ref.unit && s.load === ref.load,
  );

  if (same.length === day.length) {
    // All same value/load → max set number is the count.
    const count = Math.max(1, ...same.map((s) => s.set ?? 1));
    return Array.from({ length: count }, () => ({ value: ref.value, load: ref.load }));
  }

  // Different value/loads → collect unique combos (each represents a card/weight).
  const seen = new Map<string, SetLine>();
  for (const s of day) {
    const k = `${s.value ?? ''}|${s.unit ?? ''}|${s.load ?? ''}`;
    if (!seen.has(k)) seen.set(k, { value: s.value, load: s.load });
  }
  return [...seen.values()];
}

export function describeLastTime(l: LastTime): string {
  if (l.setLines) {
    const loads = l.setLines.map((s) => (s.load != null ? String(s.load) : null));
    const vals = l.setLines.map((s) => (s.value != null ? String(s.value) : null));
    const allSameLoad = loads.every((v) => v === loads[0]);
    const allSameVal = vals.every((v) => v === vals[0]);

    if (allSameVal && !allSameLoad) {
      // "12 reps at 27.5, 32.5, 37.5 lbs"
      const repsStr =
        l.value != null ? `${l.value} ${unitLabel(l.unit)}`.trim() : `${l.sets} sets`;
      const loadsStr = loads.map((v) => v ?? '–').join(', ');
      return `${repsStr} at ${loadsStr} lbs`;
    }

    if (!allSameVal && allSameLoad) {
      // "8, 8, 5 reps at 90 lbs"
      const vStr = vals.map((v) => v ?? '–').join(', ');
      const lStr = loads[0] != null ? ` at ${loads[0]} lbs` : '';
      return `${vStr} ${unitLabel(l.unit)}${lStr}`.trim();
    }

    // Both vary: "8/8/5 reps at 90/90/100 lbs"
    const vStr = vals.map((v) => v ?? '–').join('/');
    const lStr = loads.map((v) => v ?? '–').join('/');
    return `${vStr} ${unitLabel(l.unit)} at ${lStr} lbs`.trim();
  }

  const amount =
    l.value != null
      ? `${l.sets} × ${l.value} ${unitLabel(l.unit)}`.trim()
      : `${l.sets} set${l.sets === 1 ? '' : 's'}`;
  return l.load != null ? `${amount}, ${l.load} lbs` : amount;
}

export function formatDay(date: string): string {
  return new Date(date + 'T12:00:00').toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric',
  });
}
