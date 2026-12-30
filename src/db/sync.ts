import { notionProxy } from '../api/proxy';
import type { Category, Cause, DayStatus, Domain, Equipment, ExerciseSet, JointType, Side, Unit } from '../types';
import { weekFromDate } from '../utils/dates';
import { db } from './schema';

const DS_ID = import.meta.env.VITE_WORKOUT_LOG_DATA_SOURCE_ID as string;


// ─── Push local entries to Notion ────────────────────────────────────────────

function buildNotesString(load: number | undefined, notes: string | undefined): string | undefined {
  const parts = [load != null ? `${load}lbs` : '', notes ?? ''].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

function buildDetailString(
  side: string | undefined,
  rpe: number | undefined,
  joint: string | undefined,
  jointAngle: number | undefined,
): string | undefined {
  const parts: string[] = [];
  if (side) parts.push(side);
  if (rpe != null) parts.push(`RPE ${rpe}`);
  if (joint && jointAngle != null) parts.push(`${joint} angle ${jointAngle}°`);
  else if (jointAngle != null) parts.push(`${jointAngle}°`);
  return parts.length > 0 ? parts.join(' | ') : undefined;
}

function toNotionProperties(e: ExerciseSet): Record<string, unknown> {
  const noteStr = buildNotesString(e.load, e.notes);
  const detailStr = buildDetailString(e.side, e.rpe, e.joint, e.jointAngle);
  return {
    Exercise: { title: [{ text: { content: e.exercise } }] },
    Date: { date: { start: e.date } },
    ...(e.week != null && { Week: { number: e.week } }),
    Year: { select: { name: e.date.slice(0, 4) } },
    Category: { select: { name: e.category || 'General' } },
    ...(e.value != null && { Value: { number: e.value } }),
    ...(e.unit && e.unit !== 'none' && { Unit: { select: { name: e.unit } } }),
    ...(e.domain && { Domain: { select: { name: e.domain } } }),
    ...(e.equipment && { Equipment: { select: { name: e.equipment } } }),
    ...(e.dayStatus && { 'Day Status': { select: { name: e.dayStatus } } }),
    ...(e.cause && { Cause: { select: { name: e.cause } } }),
    ...(e.fatigue != null && { Fatigue: { number: e.fatigue } }),
    ...(detailStr && { Detail: { rich_text: [{ text: { content: detailStr } }] } }),
    ...(e.set != null && { Set: { number: e.set } }),
    ...(noteStr && { Notes: { rich_text: [{ text: { content: noteStr } }] } }),
  };
}

export function toNotionPage(e: ExerciseSet): { parent: object; properties: Record<string, unknown> } {
  return {
    parent: { type: 'data_source_id', data_source_id: DS_ID },
    properties: {
      ...toNotionProperties(e),
      'Client ID': { rich_text: [{ text: { content: e.clientId } }] },
    },
  };
}

/** Like toNotionProperties, but fields the user emptied in the edit form are cleared in Notion too. */
export function toNotionPatch(e: ExerciseSet): Record<string, unknown> {
  return {
    ...(e.value == null && { Value: { number: null } }),
    ...(!e.equipment && { Equipment: { select: null } }),
    ...(!buildNotesString(e.load, e.notes) && { Notes: { rich_text: [] } }),
    ...toNotionProperties(e),
  };
}

export interface SyncFailure {
  entry: ExerciseSet;
  message: string;
}

function parseNotionError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  try {
    const match = msg.match(/Proxy \d+: (.+)/s);
    if (match) {
      const body = JSON.parse(match[1]) as { message?: string };
      if (body.message) return body.message;
    }
  } catch { /* ignore */ }
  return msg;
}

export interface SyncResult { synced: number; failed: number; errors: SyncFailure[] }

/** Create the row in Notion, or update it in place if Notion already has it. */
async function pushEntry(entry: ExerciseSet): Promise<void> {
  let notionPageId = entry.notionPageId;
  if (notionPageId) {
    await notionProxy({
      path: `pages/${notionPageId}`,
      method: 'PATCH',
      body: { properties: toNotionPatch(entry) },
    });
  } else {
    const page = await notionProxy<{ id: string }>({
      path: 'pages',
      method: 'POST',
      body: toNotionPage(entry),
    });
    notionPageId = page.id;
  }
  await db.sets.update(entry.id!, { syncedAt: Date.now(), notionPageId });
}

async function runSync(): Promise<SyncResult> {
  const pending = await db.sets.where('syncedAt').equals(0).toArray();
  const result: SyncResult = { synced: 0, failed: 0, errors: [] };

  for (const { id } of pending) {
    // Re-read: an import or edit may have changed this row since we listed it.
    const entry = await db.sets.get(id!);
    if (!entry || entry.syncedAt !== 0) continue;
    try {
      await pushEntry(entry);
      result.synced++;
    } catch (err) {
      result.failed++;
      result.errors.push({ entry, message: parseNotionError(err) });
    }
    await new Promise<void>((r) => setTimeout(r, 150));
  }
  return result;
}

let inFlight: Promise<SyncResult> | null = null;
let runAgain = false;

/**
 * Push everything pending. Only one sync runs at a time: overlapping calls would
 * each create the same row in Notion. A call made mid-sync queues one more pass
 * so sets saved in the meantime still go out.
 */
export function syncPending(): Promise<SyncResult> {
  if (inFlight) {
    runAgain = true;
    return inFlight;
  }
  inFlight = (async () => {
    let synced = 0;
    let last: SyncResult;
    do {
      runAgain = false;
      last = await runSync();
      synced += last.synced;
    } while (runAgain);
    return { ...last, synced };
  })().finally(() => { inFlight = null; });
  return inFlight;
}

// ─── Editing ─────────────────────────────────────────────────────────────────

export interface EntryUpdate {
  exercise: string;
  category: Category;
  equipment?: Equipment;
  value?: number;
  unit?: Unit;
  load?: number;
  jointAngle?: number;
  notes?: string;
  date: string;
}

/**
 * Save edits on this device and mark the row pending. The caller then runs a
 * sync; if Notion is unreachable the edit stays queued instead of being lost.
 */
export async function updateEntry(id: number, patch: EntryUpdate): Promise<void> {
  await db.sets.update(id, { ...patch, week: weekFromDate(patch.date), syncedAt: 0 });
}

export async function updateEntryDates(ids: number[], date: string): Promise<void> {
  const week = weekFromDate(date);
  await db.transaction('rw', db.sets, async () => {
    for (const id of ids) await db.sets.update(id, { date, week, syncedAt: 0 });
  });
}

// ─── Import historical data from Notion ──────────────────────────────────────

export interface NotionPage {
  id: string;
  properties: Record<string, unknown>;
}

/**
 * Safe accessors for Notion API property objects.
 * All accept `unknown` so the caller never has to cast first.
 * Export these for any new code that reads Notion API responses —
 * use these instead of direct property access to prevent null crashes.
 */
export function safeSelectName(prop: unknown): string | undefined {
  const p = prop as { select?: { name: string } | null } | null;
  return p?.select?.name || undefined;
}
export function safeRichText(prop: unknown): string | undefined {
  const p = prop as { rich_text?: Array<{ plain_text: string }> } | null;
  return p?.rich_text?.[0]?.plain_text?.trim() || undefined;
}
export function safeNotionTitle(prop: unknown): string {
  const p = prop as { title?: Array<{ plain_text: string }> } | null;
  return p?.title?.[0]?.plain_text?.trim() ?? '';
}
export function safeNotionDate(prop: unknown): string | undefined {
  const p = prop as { date?: { start: string } | null } | null;
  return p?.date?.start || undefined;
}
export function safeNotionNumber(prop: unknown): number | undefined {
  const p = prop as { number?: number | null } | null;
  return p?.number ?? undefined;
}

// Internal aliases used within this file
function str(prop: unknown): string | undefined { return safeRichText(prop); }
function sel(prop: unknown): string | undefined { return safeSelectName(prop); }
function num(prop: unknown): number | undefined { return safeNotionNumber(prop); }
function title(prop: unknown): string { return safeNotionTitle(prop); }
function date(prop: unknown): string | undefined { return safeNotionDate(prop); }

export function fromNotionPage(page: NotionPage): Omit<ExerciseSet, 'id'> | null {
  const pr = page.properties;
  const exercise = title(pr['Exercise']);
  const entryDate = date(pr['Date']);
  if (!exercise || !entryDate) return null;

  // Detail format: "Left | RPE 7 | Elbow angle 10°" — any subset, pipe-separated.
  // Also handles old single-part format "Elbow angle 90°" and bare historical values like "2x8".
  const detailStr = str(pr['Detail']);
  const parts = detailStr ? detailStr.split(' | ') : [];
  const sideVal = parts.find(p => /^(Both|Left|Right|Each)$/.test(p)) as Side | undefined;
  const rpePart = parts.find(p => /^RPE \d+$/.test(p));
  const anglePart = parts.find(p => /^\w+ angle \d+°?$/.test(p));
  const bareAnglePart = !anglePart ? parts.find(p => /^\d+°?$/.test(p)) : undefined;
  const angleMatch = anglePart?.match(/^(\w+) angle (\d+)°?$/);
  const parsedJoint = angleMatch ? (angleMatch[1] as JointType) : undefined;
  const parsedRpe = rpePart ? Number(rpePart.slice(4)) : undefined;
  const parsedAngle = angleMatch ? Number(angleMatch[2])
    : bareAnglePart ? Number(bareAnglePart.replace('°', ''))
    : num(pr['Joint Angle']); // fallback for old Notion rows that used the number property
  // The app writes weight as a "20lbs · note" prefix, so read it back the same way.
  const rawNotes = str(pr['Notes']);
  const loadMatch = rawNotes?.match(/^(\d+(?:\.\d+)?)lbs(?: · ([\s\S]*))?$/);

  const isOurFormat = !!(sideVal || rpePart || anglePart || bareAnglePart);

  return {
    clientId: str(pr['Client ID']) || crypto.randomUUID(),
    syncedAt: Date.now(),
    notionPageId: page.id,
    source: 'notion',
    date: entryDate,
    week: num(pr['Week']),
    domain: sel(pr['Domain']) as Domain | undefined,
    equipment: sel(pr['Equipment']) as Equipment | undefined,
    dayStatus: sel(pr['Day Status']) as DayStatus | undefined,
    cause: sel(pr['Cause']) as Cause | undefined,
    fatigue: num(pr['Fatigue']),
    rpe: parsedRpe,
    jointAngle: parsedAngle,
    joint: parsedJoint,
    exercise,
    category: (sel(pr['Category']) as Category) || 'General',
    set: num(pr['Set']),
    value: num(pr['Value']),
    unit: sel(pr['Unit']) as Unit | undefined,
    side: sideVal,
    detail: isOurFormat ? undefined : detailStr,
    load: loadMatch ? Number(loadMatch[1]) : undefined,
    notes: loadMatch ? loadMatch[2] || undefined : rawNotes,
  };
}

export async function importFromNotion(
  onProgress?: (done: number, total: number) => void,
): Promise<number> {
  let cursor: string | undefined;
  let totalSeen = 0;
  const fetched: Omit<ExerciseSet, 'id'>[] = [];

  do {
    const res = await notionProxy<{
      results: NotionPage[];
      has_more: boolean;
      next_cursor: string | null;
    }>({
      path: `data_sources/${DS_ID}/query`,
      method: 'POST',
      body: { ...(cursor && { start_cursor: cursor }), page_size: 100 },
    });

    for (const page of res.results) {
      totalSeen++;
      const entry = fromNotionPage(page);
      if (entry) fetched.push(entry);
    }

    onProgress?.(totalSeen, totalSeen); // show progress as pages are fetched
    cursor = res.has_more && res.next_cursor ? res.next_cursor : undefined;
    // small pause between pages to be kind to the API
    if (cursor) await new Promise<void>((r) => setTimeout(r, 150));
  } while (cursor);

  // Compare against the database only once everything is fetched, in one
  // transaction, so rows synced while we were downloading aren't added twice.
  // Rows already on this device are never overwritten.
  const added = await db.transaction('rw', db.sets, async () => {
    const local = await db.sets.toArray();
    const byPage = new Set(local.map((s) => s.notionPageId).filter(Boolean));
    const byClient = new Map(local.map((s) => [s.clientId, s]));
    const toInsert: Omit<ExerciseSet, 'id'>[] = [];
    for (const entry of fetched) {
      if (byPage.has(entry.notionPageId)) continue;
      const mine = byClient.get(entry.clientId);
      if (mine) {
        // Reached Notion, but this device never heard back: link it, don't re-send it.
        if (!mine.notionPageId) {
          await db.sets.update(mine.id!, { notionPageId: entry.notionPageId, syncedAt: Date.now() });
        }
        continue;
      }
      toInsert.push(entry);
    }
    if (toInsert.length > 0) await db.sets.bulkAdd(toInsert);
    return toInsert.length;
  });

  await db.meta.put({ key: 'notionImportedAt', value: String(Date.now()) });
  return added;
}
