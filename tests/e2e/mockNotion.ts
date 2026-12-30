import type { Page } from '@playwright/test';

export interface FakeRow {
  id: string;
  exercise: string;
  date: string;
  category?: string | null;
  unit?: string | null;
  value?: number | null;
  domain?: string | null;
  equipment?: string | null;
  dayStatus?: string | null;
  notes?: string | null;
  detail?: string | null;
  clientId?: string | null;
  week?: number | null;
}

const sel = (v?: string | null) => ({ type: 'select', select: v ? { name: v } : null });
const txt = (v?: string | null) => ({ type: 'rich_text', rich_text: v ? [{ plain_text: v }] : [] });
const num = (v?: number | null) => ({ type: 'number', number: v ?? null });

export function notionPage(r: FakeRow) {
  return {
    id: r.id,
    properties: {
      Exercise: { type: 'title', title: [{ plain_text: r.exercise }] },
      Date: { type: 'date', date: { start: r.date } },
      Week: num(r.week), Category: sel(r.category), Unit: sel(r.unit), Value: num(r.value),
      Domain: sel(r.domain), Equipment: sel(r.equipment), 'Day Status': sel(r.dayStatus),
      Cause: sel(null), Fatigue: num(null), Set: num(null), 'Joint Angle': num(null),
      Notes: txt(r.notes), Detail: txt(r.detail), 'Client ID': txt(r.clientId),
    },
  };
}

export interface NotionMock {
  /** Pages the app created (POST /pages bodies). */
  created: Array<{ properties: Record<string, any> }>;
  patched: Array<{ path: string; body: any }>;
  /** When set, creating or updating a page fails with this message. */
  failWith: string | null;
}

/** Stands in for /api/notion. Nothing reaches the real database. */
export async function mockNotion(page: Page, rows: FakeRow[] = []): Promise<NotionMock> {
  const state: NotionMock = { created: [], patched: [], failWith: null };
  await page.route('**/api/notion', async (route) => {
    const req = route.request().postDataJSON() as { path: string; method?: string; body?: any };
    if (req.path.endsWith('/query')) {
      return route.fulfill({ json: { results: rows.map(notionPage), has_more: false, next_cursor: null } });
    }
    if (state.failWith) return route.fulfill({ status: 400, json: { message: state.failWith } });
    if (req.path === 'pages') {
      state.created.push(req.body);
      return route.fulfill({ json: { id: `created-${state.created.length}` } });
    }
    state.patched.push({ path: req.path, body: req.body });
    return route.fulfill({ json: { id: 'patched' } });
  });
  return state;
}
