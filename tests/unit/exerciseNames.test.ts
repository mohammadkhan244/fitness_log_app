import { liveQuery } from 'dexie';
import { expect, it } from 'vitest';
import { refreshExerciseNames, rememberExerciseNames } from '../../src/db/exerciseNames';
import { db } from '../../src/db/schema';
import { makeSet } from '../helpers';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const names = async () => (await db.exercises.toArray()).map((e) => e.name).sort();

it('remembers new names and ignores known ones', async () => {
  await rememberExerciseNames(['Pullups']);
  await rememberExerciseNames(['Pullups', 'Archer Cable Pull', 'Archer Cable Pull', '  ']);
  expect(await names()).toEqual(['Archer Cable Pull', 'Pullups']);
});

// Regression: "Cannot read properties of null (reading 'type')" (Oct–Dec 2026).
// A rejected write left a null in Dexie's cache and the next live query threw.
it('live queries survive a rejected duplicate name', async () => {
  await db.exercises.add({ name: 'Pullups' });
  const seen: number[] = [];
  const errors: unknown[] = [];
  const sub = liveQuery(() => db.exercises.toArray()).subscribe({
    next: (v) => seen.push(v.length), error: (e) => errors.push(e),
  });
  await wait(50);
  await db.exercises.add({ name: 'Pullups' }).catch(() => {});
  await db.exercises.add({ name: 'Brand new' });
  await wait(100);
  sub.unsubscribe();
  expect(errors).toEqual([]);
  expect(seen.at(-1)).toBe(2);
});

it('refreshing from Notion keeps names only this phone knows', async () => {
  await db.sets.add(makeSet({ exercise: 'Logged offline', syncedAt: 0 }));
  await refreshExerciseNames(['Pullups']);
  expect(await names()).toEqual(['Logged offline', 'Pullups']);
});
