import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import names from '../fixtures/loggedExerciseNames.json';
import App from '../../src/App';
import { db } from '../../src/db/schema';
import { todayEST } from '../../src/utils/dates';
import { LEGACY_SHAPES, legacyRows, makeSet, stubProxy } from '../helpers';

beforeEach(() => { stubProxy(() => ({ results: [], has_more: false, next_cursor: null, id: 'p' })); });

const TABS = ['Log', 'Dashboard', 'Insights', 'Capabilities', 'Science'];

async function openEveryTab() {
  const user = userEvent.setup();
  render(<App />);
  for (const tab of TABS) {
    await user.click(screen.getByRole('button', { name: new RegExp(`^${tab}`) }));
    await waitFor(() => expect(screen.queryByText(/^Loading/)).toBeNull());
    expect(screen.queryByText('This screen hit a problem'), `${tab} crashed`).toBeNull();
  }
}

it('every tab opens with no data at all', openEveryTab);

it('every tab opens with the full history, old shapes included', async () => {
  // Recent copies too, so the 12-week screens see the same gaps.
  const recent = LEGACY_SHAPES.map((s, i) => makeSet({ ...s, date: todayEST(), exercise: names[i * 7] }));
  await db.sets.bulkAdd([...legacyRows(names), ...recent]);
  await openEveryTab();
}, 30_000);

it('every tab opens when optional fields are null', async () => {
  const blank = { unit: null, value: null, domain: null, equipment: null, dayStatus: null, cause: null, week: null, set: null, notes: null, detail: null, load: null, fatigue: null };
  await db.sets.bulkAdd(names.slice(0, 80).map((exercise, i) => makeSet({ ...(blank as object), exercise, date: i % 2 ? todayEST() : '2025-07-01' })));
  await openEveryTab();
}, 30_000);

it('a crash in one tab leaves the others usable', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await db.sets.add(makeSet({ exercise: { broken: true } as never, date: todayEST() }));
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole('button', { name: /^Insights/ }));
  expect(await screen.findByText('This screen hit a problem')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: /^Science/ }));
  expect(await screen.findByText(/Why each goal matters/)).toBeTruthy();
  expect(screen.getByRole('button', { name: /^Log/ })).toBeTruthy();
});
