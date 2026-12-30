import { expect, it } from 'vitest';
import { CATEGORIES, EQUIPMENTS, UNIT_GROUPS } from '../../src/constants';
import { db } from '../../src/db/schema';
import { fromNotionPage, syncPending, toNotionPage, toNotionPatch, updateEntry, updateEntryDates, type NotionPage } from '../../src/db/sync';
import type { ExerciseSet } from '../../src/types';
import { makeSet, stubProxy } from '../helpers';

/** What Notion returns for what we sent. */
function echo(id: string, properties: Record<string, any>): NotionPage {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(properties)) {
    const key = v.title ? 'title' : v.rich_text ? 'rich_text' : null;
    out[k] = key ? { [key]: v[key].map((t: any) => ({ plain_text: t.text.content })) } : v;
  }
  return { id, properties: out };
}

it('a set survives the round trip through Notion', () => {
  const s = makeSet({
    exercise: 'Archer Cable Pull', load: 42.5, notes: 'smooth', side: 'Left', rpe: 8, domain: 'Gym',
    equipment: 'Machine/Cable', dayStatus: 'Reduced', cause: 'Sleep', week: 80, joint: 'Elbow', jointAngle: 90,
  });
  const back = fromNotionPage(echo('p', toNotionPage(s).properties))!;
  expect(back).toMatchObject({ ...s, syncedAt: expect.any(Number) });
});

it('every category, equipment and unit in the form is sent as a named option', () => {
  for (const category of CATEGORIES) expect(toNotionPage(makeSet({ category })).properties.Category).toEqual({ select: { name: category } });
  for (const equipment of EQUIPMENTS) expect(toNotionPage(makeSet({ equipment })).properties.Equipment).toEqual({ select: { name: equipment } });
  for (const { units } of UNIT_GROUPS) for (const { value } of units) {
    expect(toNotionPage(makeSet({ unit: value })).properties.Unit).toEqual({ select: { name: value } });
  }
  // An empty category once made Notion reject the row.
  expect(toNotionPage(makeSet({ category: '' as never })).properties.Category).toEqual({ select: { name: 'General' } });
});

it('overlapping syncs send each set once, including one added midway', async () => {
  await db.sets.bulkAdd([makeSet({ syncedAt: 0, exercise: 'A' }), makeSet({ syncedAt: 0, exercise: 'B' })]);
  let n = 0;
  const calls = stubProxy(() => ({ id: `p${++n}` }));
  const first = syncPending();
  await new Promise((r) => setTimeout(r, 30));
  await db.sets.add(makeSet({ syncedAt: 0, exercise: 'C' }));
  await Promise.all([first, syncPending(), syncPending()]);
  expect(calls.map((c) => c.body.properties.Exercise.title[0].text.content).sort()).toEqual(['A', 'B', 'C']);
  expect(await db.sets.where('syncedAt').equals(0).count()).toBe(0);
});

it('a rejected set stays on the phone and goes out next time', async () => {
  await db.sets.add(makeSet({ syncedAt: 0 }));
  stubProxy(() => { throw new Error('Category is invalid'); });
  const bad = await syncPending();
  expect(bad).toMatchObject({ synced: 0, failed: 1 });
  expect(bad.errors[0].message).toBe('Category is invalid');
  expect(await db.sets.where('syncedAt').equals(0).count()).toBe(1);

  stubProxy(() => ({ id: 'p' }));
  expect(await syncPending()).toMatchObject({ synced: 1, failed: 0 });
});

it('an edit made while Notion is down is kept, then updates the same page', async () => {
  const id = (await db.sets.add(makeSet({ notionPageId: 'page-1', side: 'Left', rpe: 7, load: 20, notes: 'x' })))!;
  await updateEntry(id, { exercise: 'Pull-ups', category: 'Slow Tempo', unit: 'reps', value: 8, date: '2026-10-19', load: undefined, notes: undefined });
  stubProxy(() => { throw new Error('down'); });
  await syncPending();
  expect(await db.sets.get(id)).toMatchObject({ value: 8, syncedAt: 0, week: 70 });

  const calls = stubProxy(() => ({ id: 'page-1' }));
  await syncPending();
  expect(calls).toHaveLength(1);
  expect(calls[0]).toMatchObject({ path: 'pages/page-1', method: 'PATCH' });
  expect(calls[0].body.properties.Notes).toEqual({ rich_text: [] }); // cleared there too
  expect(calls[0].body.properties.Detail.rich_text[0].text.content).toBe('Left | RPE 7');
});

it('editing an old row leaves its original Detail text alone', () => {
  const old = makeSet({ detail: '2x8 @100lb' }) as ExerciseSet;
  expect(toNotionPatch(old)).not.toHaveProperty('Detail');
});

it('moving a day changes the date and week of every set', async () => {
  const ids = (await db.sets.bulkAdd([makeSet(), makeSet()], { allKeys: true })) as number[];
  await updateEntryDates(ids, '2026-10-19');
  for (const s of await db.sets.toArray()) expect(s).toMatchObject({ date: '2026-10-19', week: 70, syncedAt: 0 });
});
