import { vi } from 'vitest';
import type { ExerciseSet } from '../src/types';

export function makeSet(patch: Partial<ExerciseSet> = {}): Omit<ExerciseSet, 'id'> {
  return {
    clientId: crypto.randomUUID(), syncedAt: 1, date: '2026-10-12', exercise: 'Pull-ups',
    category: 'Fast Tempo', unit: 'reps', value: 5, set: 1, ...patch,
  };
}

/** Row shapes that really exist in Notion: before the app, Domain, Equipment,
 *  Day Status, Unit and Value were often empty and sets lived in Detail. */
export const LEGACY_SHAPES: Array<Partial<ExerciseSet>> = [
  { date: '2025-06-23', category: 'General', unit: undefined, value: undefined, detail: '2x8' },
  { date: '2025-09-01', category: 'Slow Tempo', unit: 'lbs', value: 100, detail: '2x8 @100lb', notes: 'lat ceiling' },
  { date: '2026-01-15', category: 'Benchmark', unit: 'reps_total', value: 16 },
  { date: '2026-02-20', category: 'Rest/Chaos', unit: 'none', value: undefined, notes: 'chaos day' },
  { date: '2026-08-18', category: 'Guardian', unit: 'seconds', value: 30, week: 61 },
];

export function legacyRows(names: string[]): Omit<ExerciseSet, 'id'>[] {
  return names.map((exercise, i) => makeSet({
    set: undefined, source: 'notion', notionPageId: `legacy-${i}`,
    ...LEGACY_SHAPES[i % LEGACY_SHAPES.length], exercise,
  }));
}

interface Call { path: string; method?: string; body?: any }

/** Fake /api/notion. `respond` may return a value or throw to simulate failure. */
export function stubProxy(respond: (c: Call) => unknown | Promise<unknown>) {
  const calls: Call[] = [];
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    const call = JSON.parse(init.body as string) as Call;
    calls.push(call);
    try {
      return new Response(JSON.stringify(await respond(call)), { status: 200 });
    } catch (e) {
      return new Response(JSON.stringify({ message: (e as Error).message }), { status: 400 });
    }
  });
  return calls;
}

export function notionRow(id: string, props: Record<string, unknown>) {
  const p = props as Record<string, any>;
  const sel = (v?: string) => ({ select: v ? { name: v } : null });
  const text = (v?: string) => ({ rich_text: v ? [{ plain_text: v }] : [] });
  return {
    id,
    properties: {
      Exercise: { title: p.exercise ? [{ plain_text: p.exercise }] : [] },
      Date: { date: p.date ? { start: p.date } : null },
      Category: sel(p.category), Unit: sel(p.unit), Domain: sel(p.domain), Equipment: sel(p.equipment),
      'Day Status': sel(p.dayStatus), Cause: sel(p.cause),
      Value: { number: p.value ?? null }, Set: { number: p.set ?? null }, Week: { number: p.week ?? null },
      Fatigue: { number: null }, Detail: text(p.detail), Notes: text(p.notes), 'Client ID': text(p.clientId),
    },
  };
}
