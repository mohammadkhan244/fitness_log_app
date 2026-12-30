import { expect, test, type Page } from '@playwright/test';
import { mockNotion, type FakeRow } from './mockNotion';

const HISTORY: FakeRow[] = [
  { id: 'n1', exercise: 'Pullups', date: '2026-10-12', category: 'Fast Tempo', unit: 'reps', value: 6, domain: 'Home', equipment: 'Weighted Backpack', notes: '20lbs' },
  { id: 'n2', exercise: 'Cable rows', date: '2025-07-01', category: null, unit: null, value: null, detail: '2x8' },
];

async function open(page: Page, rows = HISTORY) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const notion = await mockNotion(page, rows);
  await page.goto('/');
  if (rows.length) await expect(page.getByText(/Added \d+ sets? from Notion|All synced/)).toBeVisible();
  return { notion, errors };
}

async function log(page: Page, name: string, opts: { category?: string; sets?: string; amount?: string } = {}) {
  await page.getByLabel('Exercise', { exact: true }).last().fill(name);
  await page.getByLabel('Category').last().selectOption(opts.category ?? 'Fast Tempo');
  await page.getByLabel('Sets').last().fill(opts.sets ?? '2');
  await page.getByLabel('Amount').last().fill(opts.amount ?? '8');
  await page.getByRole('button', { name: /^Save/ }).click();
}

// This sequence crashed the app before (known name, then a new one).
test('logs known and new exercises back to back without crashing', async ({ page }) => {
  const { notion, errors } = await open(page);
  for (const name of ['Pullups', 'Zorbo flap', 'Pullups', 'Another new move']) {
    await log(page, name);
    await expect(page.getByText('2 sets saved')).toBeVisible();
    await expect(page.getByLabel('Exercise', { exact: true })).toHaveValue('');
  }
  await expect.poll(() => notion.created.length).toBe(8);
  expect(notion.created[2].properties.Exercise.title[0].text.content).toBe('Zorbo flap');
  await expect(page.getByText('This screen hit a problem')).toHaveCount(0);
  expect(errors).toEqual([]);

  await page.reload();
  await page.getByLabel('Exercise', { exact: true }).fill('zorb');
  await expect(page.getByRole('option', { name: 'Zorbo flap' })).toBeVisible();
});

test('a new exercise can be mapped right after saving and lands on the heat map', async ({ page }) => {
  await open(page);
  await log(page, 'Zorbo flap');
  await expect(page.getByText("isn't on your body map yet")).toBeVisible();
  await page.getByRole('button', { name: 'Choose muscles' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: 'Save muscles' }).click();
  await expect(sheet.getByText('Pick at least one main muscle.')).toBeVisible();
  await sheet.getByRole('button', { name: 'Traps' }).first().click();
  await sheet.getByRole('button', { name: 'Save muscles' }).click();
  await expect(page.getByText('counts toward Traps')).toBeVisible();

  await page.getByRole('button', { name: /^Insights/ }).click();
  await page.getByRole('button', { name: 'back', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Traps: 2 sets' })).toBeVisible();
  await page.getByRole('button', { name: 'mobility', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Traps: 0 sets' })).toBeVisible();
});

test('a stretch lands on the mobility map', async ({ page }) => {
  await open(page, []);
  await page.getByLabel('Unit').selectOption('seconds');
  await log(page, 'Pigeon stretch', { category: 'Skills', amount: '30' });
  await expect(page.getByText('2 sets saved')).toBeVisible();
  await page.getByRole('button', { name: /^Insights/ }).click();
  await page.getByRole('button', { name: 'mobility', exact: true }).click();
  await page.getByRole('button', { name: 'back', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Glutes: 2 sets' }).first()).toBeVisible();
});

test('repeats last time in one tap', async ({ page }) => {
  await open(page);
  await page.getByLabel('Exercise', { exact: true }).fill('Pullups');
  await expect(page.getByLabel('Category')).toHaveValue('Fast Tempo');
  await page.getByRole('button', { name: 'Repeat' }).click();
  await expect(page.getByLabel('Amount')).toHaveValue('6');
  await expect(page.getByLabel('Lbs')).toHaveValue('20');
});

test('explains what is missing and keeps what you typed', async ({ page }) => {
  const { notion } = await open(page);
  await page.getByLabel('Exercise', { exact: true }).fill('Zorbo flap');
  await page.getByRole('button', { name: /^Save/ }).click();
  await expect(page.getByText('Pick a category')).toBeVisible();
  expect(notion.created).toHaveLength(0);
  await page.getByRole('button', { name: /^Dashboard/ }).click();
  await page.getByRole('button', { name: /^Log/ }).click();
  await expect(page.getByLabel('Exercise', { exact: true })).toHaveValue('Zorbo flap');
  await page.reload();
  await expect(page.getByLabel('Exercise', { exact: true })).toHaveValue('Zorbo flap');
});

test('a double tap saves once', async ({ page }) => {
  await open(page);
  await page.getByLabel('Exercise', { exact: true }).fill('Pullups');
  await page.getByRole('button', { name: /^Save/ }).dblclick();
  await expect(page.getByText('1 set saved')).toBeVisible();
  await page.getByRole('button', { name: /^Dashboard/ }).click();
  await expect(page.getByText('Total sets logged').locator('..')).toContainText('3');
});

test('works offline and syncs on reconnect', async ({ page, context }) => {
  const { notion } = await open(page);
  await context.setOffline(true);
  await log(page, 'Pullups');
  await expect(page.getByText(/2 sets saved here, will sync later/)).toBeVisible();
  expect(notion.created).toHaveLength(0);
  await context.setOffline(false);
  await expect.poll(() => notion.created.length).toBe(2);
  await expect(page.getByText(/All synced/)).toBeVisible();
});

test('a Notion rejection is explained and recoverable', async ({ page }) => {
  const { notion } = await open(page);
  notion.failWith = 'Category is invalid';
  await log(page, 'Pullups', { sets: '1' });
  await expect(page.getByText("Notion didn't accept the category")).toBeVisible();
  notion.failWith = null;
  await page.getByRole('button', { name: 'Fix and sync' }).click();
  await expect(page.getByText(/All synced/)).toBeVisible();
  expect(notion.created).toHaveLength(1);
});

test('old workouts can still be opened and edited', async ({ page }) => {
  const { notion } = await open(page);
  await page.getByRole('button', { name: /^Dashboard/ }).click();
  await page.locator('[title*="69"], [aria-label*="69"]').first().click();
  await page.getByRole('button', { name: /Edit Pullups/ }).click();
  await page.getByRole('dialog').getByPlaceholder('Value').fill('7');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect.poll(() => notion.patched.length).toBe(1);
  expect(notion.patched[0]).toMatchObject({ path: 'pages/n1', body: { properties: { Value: { number: 7 } } } });
});
