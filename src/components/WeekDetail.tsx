import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import { CATEGORIES, EQUIPMENTS, unitLabel } from '../constants';
import { updateEntry, updateEntryDates } from '../db/sync';
import type { Category, Equipment, ExerciseSet, Unit } from '../types';
import { PROGRAM_START, weekFromDate } from '../utils/dates';
import { UnitOptions } from './ExerciseRow';

interface Props {
  week: number;
  sync: () => Promise<void>;
  onClose: () => void;
}

const PROGRAM_START_MS = Date.parse(PROGRAM_START);

function weekDateRange(week: number): [string, string] {
  const startMs = PROGRAM_START_MS + (week - 1) * 7 * 24 * 3600 * 1000;
  const endMs = startMs + 7 * 24 * 3600 * 1000;
  const fmt = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  return [fmt(startMs), fmt(endMs)];
}

interface EditState {
  id: number;
  exercise: string;
  category: string;
  equipment: string;
  value: string;
  unit: string;
  load: string;
  jointAngle: string;
  notes: string;
  date: string;
}

const inputCls = 'bg-gray-900 border border-gray-700 rounded-lg px-2 h-11 text-base text-gray-100 focus:outline-none focus:border-blue-500';

export default function WeekDetail({ week, sync, onClose }: Props) {
  const [start, end] = weekDateRange(week);
  const [editingDate, setEditingDate] = useState<string | null>(null);
  const [pendingDate, setPendingDate] = useState('');
  const [editingEntry, setEditingEntry] = useState<EditState | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const allEntries = useLiveQuery(async () => {
    const all = await db.sets.toArray();
    const matched = all.filter(
      (s) => s.week === week || (s.date >= start && s.date < end) || weekFromDate(s.date) === week,
    );
    return matched.sort((a, b) => a.date.localeCompare(b.date));
  }, [week]);

  const byDate = new Map<string, ExerciseSet[]>();
  for (const e of allEntries ?? []) {
    const arr = byDate.get(e.date) ?? [];
    arr.push(e);
    byDate.set(e.date, arr);
  }

  function openEdit(e: ExerciseSet) {
    setEditingEntry({
      id: e.id!,
      exercise: e.exercise,
      category: e.category ?? '',
      equipment: e.equipment ?? '',
      value: e.value != null ? String(e.value) : '',
      unit: e.unit ?? 'reps',
      load: e.load != null ? String(e.load) : '',
      jointAngle: e.jointAngle != null ? String(e.jointAngle) : '',
      notes: e.notes ?? '',
      date: e.date,
    });
    setEditingDate(null);
  }

  function patchEdit(patch: Partial<EditState>) {
    setEditingEntry((prev) => prev ? { ...prev, ...patch } : prev);
  }

  async function handleSaveEdit(s: EditState) {
    if (!s.exercise.trim()) return;
    setSaving(true);
    try {
      await updateEntry(s.id, {
        exercise: s.exercise.trim(),
        category: (s.category || 'General') as Category,
        equipment: (s.equipment || undefined) as Equipment | undefined,
        value: s.value ? Number(s.value) : undefined,
        unit: (s.unit || 'reps') as Unit,
        load: s.load ? Number(s.load) : undefined,
        jointAngle: s.jointAngle ? Number(s.jointAngle) : undefined,
        notes: s.notes || undefined,
        date: s.date,
      });
      setEditingEntry(null);
      setError('');
      void sync();
    } catch (err) {
      console.error(err);
      setError("Couldn't save that change. Try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleMoveDate(dayEntries: ExerciseSet[], newDate: string) {
    if (!newDate || newDate === dayEntries[0]?.date) { setEditingDate(null); return; }
    setSaving(true);
    try {
      await updateEntryDates(dayEntries.map((e) => e.id!), newDate);
      setEditingDate(null);
      setError('');
      void sync();
    } catch (err) {
      console.error(err);
      setError("Couldn't move those sets. Try again.");
    } finally {
      setSaving(false);
    }
  }

  const totalSets = allEntries?.length ?? 0;

  return (
    <div className="fixed inset-0 z-40 bg-black/60 flex flex-col justify-end" onClick={onClose}>
      <div
        className="bg-gray-900 rounded-t-2xl max-h-[85vh] overflow-auto pb-[env(safe-area-inset-bottom)]"
        role="dialog"
        aria-label={`Week ${week}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full bg-gray-700" />
        </div>

        <div className="px-4 pb-2 flex items-center justify-between">
          <div>
            <span className="text-base font-semibold text-gray-100">Week {week}</span>
            <span className="text-xs text-gray-400 ml-2">{start} → {end}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-gray-400">{totalSets} sets</span>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-white text-xl leading-none w-11 h-11 flex items-center justify-center"
              aria-label="Close"
            >
              ×
            </button>
          </div>
        </div>

        {error && <p role="alert" className="px-4 pb-2 text-sm text-red-300">{error}</p>}

        {!allEntries ? (
          <div className="p-4 text-xs text-gray-400 text-center">Loading…</div>
        ) : allEntries.length === 0 ? (
          <div className="p-4 text-xs text-gray-400 text-center">No entries found for week {week}.</div>
        ) : (
          <div className="px-4 pb-6 space-y-4">
            {Array.from(byDate.entries()).map(([date, dayEntries]) => (
              <div key={date}>
                {/* Day header */}
                <div className="sticky top-0 bg-gray-900 py-1 mb-2 flex items-center justify-between">
                  {editingDate === date ? (
                    <div className="flex items-center gap-2 flex-1">
                      <input
                        type="date"
                        defaultValue={date}
                        onChange={(e) => setPendingDate(e.target.value)}
                        className="bg-gray-800 border border-gray-700 rounded-lg px-2 h-8 text-sm text-gray-100 focus:outline-none focus:border-blue-500"
                      />
                      <button
                        onClick={() => void handleMoveDate(dayEntries, pendingDate || date)}
                        disabled={saving}
                        className="text-xs text-blue-400 hover:text-blue-300 font-medium disabled:opacity-50"
                      >
                        {saving ? 'Moving…' : 'Move all'}
                      </button>
                      <button onClick={() => setEditingDate(null)} className="text-xs text-gray-400 hover:text-gray-300">
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="text-xs text-gray-400 font-medium">
                        {new Date(date + 'T12:00:00').toLocaleDateString('en-US', {
                          weekday: 'short', month: 'short', day: 'numeric',
                        })}
                        {dayEntries[0]?.domain && (
                          <span className="ml-2 text-gray-400">· {dayEntries[0].domain}</span>
                        )}
                      </span>
                      <button
                        onClick={() => { setEditingDate(date); setPendingDate(date); setEditingEntry(null); }}
                        className="h-11 px-2 text-sm text-blue-300 hover:text-blue-200"
                      >
                        Move day
                      </button>
                    </>
                  )}
                </div>

                {/* Entries */}
                <div className="space-y-1">
                  {dayEntries.map((e) => (
                    editingEntry !== null && editingEntry.id === e.id ? (
                      /* ── Full edit form ── */
                      <div key={e.id} className="bg-gray-800 border border-gray-700 rounded-xl p-3 space-y-2 my-1">
                        {/* Exercise name */}
                        <input
                          type="text"
                          value={editingEntry.exercise}
                          onChange={(ev) => patchEdit({ exercise: ev.target.value })}
                          placeholder="Exercise"
                          className={`w-full ${inputCls}`}
                        />
                        {/* Category + Equipment */}
                        <div className="flex gap-2">
                          <select
                            value={editingEntry.category}
                            onChange={(ev) => patchEdit({ category: ev.target.value })}
                            className={`flex-1 ${inputCls}`}
                          >
                            <option value="">Category</option>
                            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                          </select>
                          <select
                            value={editingEntry.equipment}
                            onChange={(ev) => patchEdit({ equipment: ev.target.value })}
                            className={`flex-1 ${inputCls}`}
                          >
                            <option value="">Equipment</option>
                            {EQUIPMENTS.map((eq) => <option key={eq}>{eq}</option>)}
                          </select>
                        </div>
                        {/* Value + Unit + Load */}
                        <div className="flex gap-2 items-center">
                          <input
                            type="number"
                            value={editingEntry.value}
                            onChange={(ev) => patchEdit({ value: ev.target.value })}
                            placeholder="Value"
                            inputMode="decimal"
                            step="any"
                            className={`w-16 text-center ${inputCls}`}
                          />
                          <select
                            value={editingEntry.unit}
                            onChange={(ev) => patchEdit({ unit: ev.target.value })}
                            className={`flex-1 ${inputCls}`}
                          >
                            <UnitOptions current={editingEntry.unit} />
                          </select>
                          <div className="flex items-center gap-1 flex-shrink-0">
                            <input
                              type="number"
                              value={editingEntry.load}
                              onChange={(ev) => patchEdit({ load: ev.target.value })}
                              placeholder="lbs"
                              inputMode="decimal"
                              step="any"
                              className={`w-14 text-center ${inputCls}`}
                            />
                            <span className="text-xs text-gray-400">lbs</span>
                          </div>
                        </div>
                        {/* Joint Angle — only for Overcoming Isometric */}
                        {editingEntry.category === 'Overcoming Isometric' && (
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              value={editingEntry.jointAngle}
                              onChange={(ev) => patchEdit({ jointAngle: ev.target.value })}
                              placeholder="Joint Angle (°)"
                              inputMode="numeric"
                              min="0"
                              max="360"
                              className={`w-36 ${inputCls}`}
                            />
                            <span className="text-xs text-gray-400">degrees</span>
                          </div>
                        )}
                        {/* Date */}
                        <input
                          type="date"
                          value={editingEntry.date}
                          onChange={(ev) => patchEdit({ date: ev.target.value })}
                          className={`w-full ${inputCls}`}
                        />
                        {/* Notes */}
                        <input
                          type="text"
                          value={editingEntry.notes}
                          onChange={(ev) => patchEdit({ notes: ev.target.value })}
                          placeholder="Notes (optional)"
                          className={`w-full ${inputCls} placeholder-gray-500`}
                        />
                        {/* Actions */}
                        <div className="flex gap-2 pt-1">
                          <button
                            onClick={() => void handleSaveEdit(editingEntry)}
                            disabled={saving || !editingEntry.exercise.trim()}
                            className="flex-1 h-11 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 disabled:opacity-40 rounded-lg text-sm font-semibold text-white transition-colors"
                          >
                            {saving ? 'Saving…' : 'Save'}
                          </button>
                          <button
                            onClick={() => setEditingEntry(null)}
                            className="h-11 px-4 text-sm text-gray-400 hover:text-gray-200 transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* ── Normal row ── */
                      <div key={e.id} className="flex items-center gap-2 text-sm py-1 border-b border-gray-800/50 min-h-11">
                        <span className="text-gray-300 flex-1 min-w-0 truncate">{e.exercise}</span>
                        {e.set != null && (
                          <span className="text-gray-400 text-xs flex-shrink-0">set {e.set}</span>
                        )}
                        {e.value != null && (
                          <span className="text-amber-400 text-xs font-medium flex-shrink-0">
                            {e.value} {unitLabel(e.unit)}
                            {e.load != null && <span className="text-gray-400 font-normal"> @ {e.load}lbs</span>}
                          </span>
                        )}
                        {e.value == null && e.detail && (
                          <span className="text-amber-400 text-xs font-medium flex-shrink-0">{e.detail}</span>
                        )}
                        {e.category && e.category !== 'General' && (
                          <span className="text-gray-400 text-xs flex-shrink-0">{e.category}</span>
                        )}
                        <button
                          onClick={() => openEdit(e)}
                          className="h-11 px-2 text-sm text-blue-300 hover:text-blue-200 flex-shrink-0"
                          aria-label={`Edit ${e.exercise}, set ${e.set ?? 1}`}
                        >
                          Edit
                        </button>
                      </div>
                    )
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
