import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { db } from '../../src/db/schema';
import { importFromNotion } from '../../src/db/sync';
import { weekFromDate } from '../../src/utils/dates';
import { makeSet, notionRow, stubProxy } from '../helpers';

/** Stores exactly as each released version created them. Append, never edit. */
const RELEASED: Array<Record<string, string>> = [
  { sets: '++id, clientId, syncedAt, date', exercises: '++id, &name', meta: 'key' },
  { sets: '++id, clientId, syncedAt, date, notionPageId, source', exercises: '++id, &name', meta: 'key' },
  { sets: '++id, clientId, syncedAt, date, notionPageId, source, week', exercises: '++id, &name', meta: 'key', exerciseAliases: '++id, alias' },
  { sets: '++id, clientId, syncedAt, date, notionPageId, source, week', exercises: '++id, &name', meta: 'key', exerciseAliases: '++id, alias', inbox: '++id, clientId, syncedAt, week, createdAt' },
  { sets: '++id, clientId, syncedAt, date, notionPageId, source, week', exercises: '++id, &name', meta: 'key', exerciseAliases: '++id, alias', inbox: '++id, clientId, syncedAt, week, createdAt', exerciseMuscleOverrides: '++id, &normalizedName' },
];

describe('updating the app keeps the workouts already on the phone', () => {
  it.each(RELEASED.map((stores, i) => [i + 1, stores] as const))('from database v%i', async (version, stores) => {
    db.close();
    await Dexie.delete('fitness2');
    const old = new Dexie('fitness2');
    old.version(version).stores(stores);
    const rows = [
      makeSet({ exercise: 'Synced', notionPageId: 'p1' }),
      makeSet({ exercise: 'Waiting to sync', syncedAt: 0 }),
      makeSet({ exercise: 'Very old', unit: undefined, value: undefined, detail: '2x8' }),
    ];
    await old.table('sets').bulkAdd(rows);
    await old.table('exercises').add({ name: 'Synced' });
    old.close();

    await db.open();
    const kept = (await db.sets.toArray()).map(({ id: _id, ...rest }) => rest);
    expect(kept).toEqual(rows.map((r) => JSON.parse(JSON.stringify(r))).map((r, i) => ({ ...rows[i], ...r })));
    expect(await db.exercises.count()).toBe(1);
    expect(await db.sets.where('syncedAt').equals(0).count()).toBe(1);
  });
});

describe('import from Notion', () => {
  const respond = (rows: unknown[]) => () => ({ results: rows, has_more: false, next_cursor: null });

  it('reads old rows with missing fields and keeps their raw text', async () => {
    stubProxy(respond([
      notionRow('a', { exercise: 'Cable rows', date: '2025-06-24', detail: '2x8 @100lb', notes: 'original note' }),
      notionRow('b', { exercise: '', date: '2025-06-24' }),
      notionRow('c', { exercise: 'No date' }),
    ]));
    expect(await importFromNotion()).toBe(1);
    expect(await db.sets.toCollection().first()).toMatchObject({
      exercise: 'Cable rows', category: 'General', detail: '2x8 @100lb', notes: 'original note', date: '2025-06-24',
    });
  });

  it('never overwrites or repeats rows already on the phone', async () => {
    await db.sets.bulkAdd([
      makeSet({ exercise: 'My edited name', notionPageId: 'a', value: 9 }),
      // Reached Notion, but the reply was lost.
      makeSet({ exercise: 'Lost reply', clientId: 'mine', syncedAt: 0 }),
    ]);
    stubProxy(respond([
      notionRow('a', { exercise: 'Old name', date: '2026-10-12', value: 1 }),
      notionRow('b', { exercise: 'Lost reply', date: '2026-10-12', clientId: 'mine' }),
      notionRow('c', { exercise: 'Actually new', date: '2026-10-12' }),
    ]));
    expect(await importFromNotion()).toBe(1);
    expect(await importFromNotion()).toBe(0);
    const rows = await db.sets.toArray();
    expect(rows.map((r) => r.exercise).sort()).toEqual(['Actually new', 'Lost reply', 'My edited name']);
    expect(rows.find((r) => r.clientId === 'mine')).toMatchObject({ notionPageId: 'b' });
    expect(rows.every((r) => r.syncedAt > 0)).toBe(true);
  });

  it('reads back the weight, side and RPE the app wrote', async () => {
    stubProxy(respond([
      notionRow('a', { exercise: 'Pull-ups', date: '2026-10-12', notes: '20lbs · felt light', detail: 'Left | RPE 7' }),
    ]));
    await importFromNotion();
    expect(await db.sets.toCollection().first()).toMatchObject({ load: 20, notes: 'felt light', side: 'Left', rpe: 7 });
  });
});

it('weeks start on Monday, across daylight-saving changes and the new year', () => {
  expect(weekFromDate('2025-06-23')).toBe(1);
  expect(weekFromDate('2025-06-29')).toBe(1);
  expect(weekFromDate('2025-06-30')).toBe(2);
  expect(weekFromDate('2026-11-01')).toBe(71); // clocks go back
  expect(weekFromDate('2026-11-02')).toBe(72);
  expect(weekFromDate('2027-01-03')).toBe(80);
});
