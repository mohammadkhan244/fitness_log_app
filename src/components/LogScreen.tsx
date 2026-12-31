import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { rememberExerciseNames } from '../db/exerciseNames';
import { db } from '../db/schema';
import { describeMapping, type MappingSummary } from '../hooks/useBodyMap';
import { useExerciseMuscleOverrides } from '../hooks/useExerciseMuscleOverrides';
import { useExercises } from '../hooks/useExercises';
import { todayEST, weekFromDate } from '../utils/dates';
import { findLastTime, isBlankRow, rowToSets, validateRow, type RowErrors } from '../utils/logEntry';
import ExerciseRow, { type RowState } from './ExerciseRow';
import MuscleOverrideEditor from './MuscleOverrideEditor';
import SessionHeader, { type SessionValues } from './SessionHeader';

const SESSION_KEY = 'session-meta';
const DRAFT_KEY = 'log-draft';

function loadSession(): SessionValues {
  const today = todayEST();
  const base: SessionValues = { date: today, week: String(weekFromDate(today)), domain: 'Gym', dayStatus: 'Full' };
  try {
    const { savedOn, ...saved } = JSON.parse(localStorage.getItem(SESSION_KEY) ?? '{}') as
      Partial<SessionValues> & { savedOn?: string };
    // Keep a backdated session while you finish it today; start fresh tomorrow.
    if (savedOn === today) return { ...base, ...saved };
    return { ...base, domain: saved.domain ?? base.domain };
  } catch {
    return base;
  }
}

function newRow(): RowState {
  return {
    key: crypto.randomUUID(),
    exercise: '', category: '', equipment: '',
    sets: '', reps: '', unit: 'reps', load: '',
    jointAngle: '', joint: '', side: '', rpe: '', notes: '',
  };
}

/** Unsaved cards survive tab switches, app updates and reloads. */
function loadDraft(): RowState[] {
  try {
    const rows = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? '[]') as Partial<RowState>[];
    if (Array.isArray(rows) && rows.length > 0) return rows.map((r) => ({ ...newRow(), ...r }));
  } catch { /* ignore a corrupt draft */ }
  return [newRow()];
}

function persist(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
}

interface Saved {
  sets: number;
  /** Exercises logged for the first time, with where they land on the body map. */
  firstTimers: string[];
}

export default function LogScreen({ sync }: { sync: () => Promise<void> }) {
  const [session, setSession] = useState<SessionValues>(loadSession);
  const [rows, setRows] = useState<RowState[]>(loadDraft);
  const [errors, setErrors] = useState<Record<string, RowErrors>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [mapping, setMapping] = useState<string | null>(null);
  const savingRef = useRef(false);

  const { names: exerciseNames } = useExercises();
  const { overrides } = useExerciseMuscleOverrides();
  const history = useLiveQuery(() => db.sets.toArray(), []);
  const lastTimes = useMemo(
    () => new Map(rows.map((r) => [r.key, findLastTime(history ?? [], r.exercise)])),
    [rows, history],
  );

  useEffect(() => persist(DRAFT_KEY, rows.every(isBlankRow) ? [] : rows), [rows]);

  function updateSession(patch: Partial<SessionValues>) {
    setSession((prev) => {
      const next = { ...prev, ...patch };
      if (patch.date) next.week = String(weekFromDate(patch.date));
      persist(SESSION_KEY, { ...next, savedOn: todayEST() });
      return next;
    });
  }

  function updateRow(key: string, patch: Partial<RowState>) {
    setSaved(null);
    setFormError('');
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev[key] };
      for (const field of Object.keys(patch)) delete next[field as keyof RowErrors];
      return { ...prev, [key]: next };
    });
    setRows((prev) => prev.map((r) => {
      if (r.key !== key) return r;
      const next = { ...r, ...patch };
      // Picking a known exercise fills in what we already know about it.
      if (patch.category !== undefined) next.prefilled = false;
      else if (patch.exercise !== undefined && (!r.category || r.prefilled)) {
        const last = findLastTime(history ?? [], patch.exercise);
        next.prefilled = !!last;
        if (!last) next.category = '';
        else {
          next.category = last.category || '';
          next.equipment = last.equipment ?? next.equipment;
          if (last.unit && last.unit !== 'none') next.unit = last.unit;
        }
      }
      return next;
    }));
  }

  async function handleSave() {
    if (savingRef.current) return; // a double tap must not log the workout twice
    const filled = rows.filter((r) => !isBlankRow(r));
    if (filled.length === 0) {
      setFormError('Add an exercise first.');
      return;
    }
    const found = Object.fromEntries(
      filled.map((r) => [r.key, validateRow(r)] as const).filter(([, e]) => Object.keys(e).length > 0),
    );
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setFormError('A few things need a fix above.');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setFormError('');
    try {
      const entries = filled.flatMap((r) => rowToSets(r, session));
      const names = [...new Set(entries.map((e) => e.exercise))];
      const firstTimers = names.filter((n) => !findLastTime(history ?? [], n));
      await db.sets.bulkAdd(entries);
      setRows([newRow()]);
      setSaved({ sets: entries.length, firstTimers });
      // The workout is safe at this point; a failure below must not say otherwise.
      await rememberExerciseNames(names).catch((e) => console.error('[exercises]', e));
      void sync();
    } catch (err) {
      console.error(err);
      setFormError("Couldn't save. Your entries are still here, so try again.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const setCount = rows.filter((r) => !isBlankRow(r)).reduce((n, r) => {
    if (r.perSetLines && r.perSetLines.length > 0) return n + r.perSetLines.length;
    return n + (Number(r.sets) || 1);
  }, 0);

  return (
    <div className="max-w-lg mx-auto pb-24">
      <SessionHeader values={session} onChange={updateSession} />

      <div className="p-4 space-y-4">
        {saved && (
          <div role="status" className="rounded-2xl border border-green-800 bg-green-950/60 p-4 space-y-3">
            <p className="text-base font-medium text-green-200">
              {saved.sets} set{saved.sets === 1 ? '' : 's'} saved. Nice work.
            </p>
            {saved.firstTimers.map((name) => (
              <FirstTimer
                key={name}
                name={name}
                summary={describeMapping(name, overrides)}
                onEdit={() => setMapping(name)}
              />
            ))}
          </div>
        )}

        {rows.map((row, i) => (
          <ExerciseRow
            key={row.key}
            row={row}
            index={i}
            exerciseNames={exerciseNames}
            lastTime={lastTimes.get(row.key) ?? null}
            errors={errors[row.key] ?? {}}
            canRemove={rows.length > 1}
            onChange={(patch) => updateRow(row.key, patch)}
            onRemove={() => setRows((prev) => prev.filter((r) => r.key !== row.key))}
            autoFocus={i > 0 && i === rows.length - 1 && row.exercise === ''}
          />
        ))}

        <button
          type="button"
          onClick={() => setRows((prev) => [...prev, newRow()])}
          className="w-full h-12 border border-gray-700 rounded-xl text-base text-gray-200 hover:bg-gray-900 active:bg-gray-800"
        >
          Add another exercise
        </button>
      </div>

      <div className="fixed inset-x-0 z-20 above-nav bg-gray-950/95 border-t border-gray-800 px-4 py-3">
        <div className="max-w-lg mx-auto">
          {formError && <p role="alert" className="mb-2 text-sm text-red-300">{formError}</p>}
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="w-full h-12 bg-blue-600 hover:bg-blue-500 active:bg-blue-700 disabled:opacity-60 rounded-xl text-base font-semibold text-white"
          >
            {saving ? 'Saving…' : setCount > 0 ? `Save ${setCount} set${setCount === 1 ? '' : 's'}` : 'Save workout'}
          </button>
        </div>
      </div>

      {mapping && <MuscleOverrideEditor exerciseName={mapping} onClose={() => setMapping(null)} />}
    </div>
  );
}

function FirstTimer({ name, summary, onEdit }: { name: string; summary: MappingSummary; onEdit: () => void }) {
  const mapped = summary.source !== 'none';
  return (
    <div className="flex items-center gap-3 border-t border-green-900 pt-3">
      <p className="flex-1 min-w-0 text-sm text-gray-200">
        <span className="font-medium">{name}</span>{' '}
        {mapped
          ? `counts toward ${summary.muscles.join(', ')}${summary.source === 'guess' ? ' (our best guess)' : ''}.`
          : "isn't on your body map yet."}
      </p>
      <button
        type="button"
        onClick={onEdit}
        className="h-11 px-3 flex-shrink-0 text-sm font-medium text-blue-300 hover:text-blue-200"
      >
        {mapped ? 'Change' : 'Choose muscles'}
      </button>
    </div>
  );
}
