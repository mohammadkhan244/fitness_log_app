import { db } from './schema';

/** Add names to the autocomplete list, skipping any already there. Safe to repeat. */
export async function rememberExerciseNames(names: string[]): Promise<void> {
  const wanted = [...new Set(names.map((n) => n.trim()).filter(Boolean))];
  await db.transaction('rw', db.exercises, async () => {
    const known = new Set(await db.exercises.where('name').anyOf(wanted).keys());
    const missing = wanted.filter((n) => !known.has(n));
    if (missing.length > 0) await db.exercises.bulkAdd(missing.map((name) => ({ name })));
  });
}

/** Replace the list with Notion's names plus every name logged on this device. */
export async function refreshExerciseNames(fromNotion: Iterable<string>): Promise<void> {
  await db.transaction('rw', db.exercises, db.sets, db.meta, async () => {
    const names = new Set(fromNotion);
    await db.sets.each((s) => { if (s.exercise) names.add(s.exercise); });
    await db.exercises.clear();
    await db.exercises.bulkAdd([...names].map((name) => ({ name })));
    await db.meta.put({ key: 'exercisesCachedAt', value: String(Date.now()) });
  });
}
