import Dexie, { type EntityTable } from 'dexie';
import type { CachedExercise, ExerciseAlias, ExerciseMuscleOverride, ExerciseSet, InboxEntry, Meta } from '../types';

class FitnessDB extends Dexie {
  sets!: EntityTable<ExerciseSet, 'id'>;
  exercises!: EntityTable<CachedExercise, 'id'>;
  meta!: EntityTable<Meta, 'key'>;
  exerciseAliases!: EntityTable<ExerciseAlias, 'id'>;
  inbox!: EntityTable<InboxEntry, 'id'>;
  exerciseMuscleOverrides!: EntityTable<ExerciseMuscleOverride, 'id'>;

  constructor() {
    // cache: 'disabled' is deliberate. Dexie 4's live-query cache stores a null
    // op when a write fails (e.g. a duplicate name), and the next live query then
    // crashes with "Cannot read properties of null (reading 'type')". Live
    // queries still update without it. Covered by tests/unit/exerciseNames.test.ts.
    super('fitness2', { cache: 'disabled' });
    this.version(1).stores({
      sets: '++id, clientId, syncedAt, date',
      exercises: '++id, &name',
      meta: 'key',
    });
    this.version(2).stores({
      sets: '++id, clientId, syncedAt, date, notionPageId, source',
      exercises: '++id, &name',
      meta: 'key',
    });
    this.version(3).stores({
      sets: '++id, clientId, syncedAt, date, notionPageId, source, week',
      exercises: '++id, &name',
      meta: 'key',
      exerciseAliases: '++id, alias',
    });
    // v4: add inbox table
    this.version(4).stores({
      sets: '++id, clientId, syncedAt, date, notionPageId, source, week',
      exercises: '++id, &name',
      meta: 'key',
      exerciseAliases: '++id, alias',
      inbox: '++id, clientId, syncedAt, week, createdAt',
    });
    // v5: add exerciseMuscleOverrides table
    this.version(5).stores({
      sets: '++id, clientId, syncedAt, date, notionPageId, source, week',
      exercises: '++id, &name',
      meta: 'key',
      exerciseAliases: '++id, alias',
      inbox: '++id, clientId, syncedAt, week, createdAt',
      exerciseMuscleOverrides: '++id, &normalizedName',
    });
  }
}

export const db = new FitnessDB();
