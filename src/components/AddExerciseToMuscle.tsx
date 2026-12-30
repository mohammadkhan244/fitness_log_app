import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import type { Muscle } from '../hooks/useBodyMap';
import type { MovementPattern } from '../types';
import { addExerciseToMuscle, isKnownExercise } from '../utils/addExerciseToMuscle';

interface Props {
  muscle: Muscle;
  mode: 'strength' | 'mobility';
  onClose: () => void;
}

const STRENGTH_PATTERNS: MovementPattern[] = ['push', 'pull', 'hinge', 'squat', 'carry', 'rotate', 'other'];

export default function AddExerciseToMuscle({ muscle, mode, onClose }: Props) {
  const allExercises = useLiveQuery(() => db.exercises.orderBy('name').toArray(), []) ?? [];

  const [query, setQuery] = useState('');
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [role, setRole] = useState<'primary' | 'secondary' | null>(null);
  const [pattern, setPattern] = useState<MovementPattern>('other');
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    setTimeout(() => inputRef.current?.focus(), 50);
  }, []);

  const trimmed = query.trim();

  const filtered = allExercises
    .map((e) => e.name)
    .filter((name) => !trimmed || name.toLowerCase().includes(trimmed.toLowerCase()))
    .slice(0, 8);

  // Show "Use '...'" option when user typed something not in the list
  const showUseTyped =
    trimmed.length > 0 &&
    !filtered.some((n) => n.toLowerCase() === trimmed.toLowerCase());

  async function select(name: string) {
    setSelectedName(name);
    setQuery(name);
    setRole(null);
    setError('');
    const known = await isKnownExercise(name);
    setIsNew(!known);
    if (mode === 'mobility') setPattern('stretching');
  }

  async function handleAdd() {
    if (!selectedName) {
      setError('Type or pick an exercise name first.');
      return;
    }
    if (!role) {
      setError('Choose main muscle or helping muscle.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await addExerciseToMuscle(selectedName, muscle, role, pattern);
      onClose();
    } catch (err) {
      console.error(err);
      setError("Couldn't save. Try again.");
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex flex-col justify-end"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label={`Add an exercise to ${muscle}`}
        className="bg-gray-900 rounded-t-2xl max-h-[90vh] overflow-auto pb-[env(safe-area-inset-bottom)] w-full max-w-lg mx-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full bg-gray-700" />
        </div>

        <div className="px-4 pb-6 space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-base font-semibold text-gray-100">Add an exercise</h2>
              <p className="text-sm text-gray-400">for {muscle}</p>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-300 w-11 h-11 -mt-2 -mr-2 text-2xl leading-none"
              aria-label="Close"
            >×</button>
          </div>

          {/* Search */}
          <div>
            <label className="text-sm text-gray-300 block mb-1.5">Exercise name</label>
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => { setQuery(e.target.value); setSelectedName(null); setRole(null); setError(''); }}
              placeholder="Search or type a name"
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 h-11 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:border-blue-500"
            />

            {/* Exercise list */}
            {!selectedName && (filtered.length > 0 || showUseTyped) && (
              <ul className="mt-1 bg-gray-800 border border-gray-700 rounded-xl overflow-hidden divide-y divide-gray-700/50">
                {filtered.map((name) => (
                  <li key={name}>
                    <button
                      type="button"
                      onClick={() => select(name)}
                      className="w-full min-h-11 text-left px-3 py-2 text-sm text-gray-200 hover:bg-gray-700 active:bg-gray-600"
                    >
                      {name}
                    </button>
                  </li>
                ))}
                {showUseTyped && (
                  <li>
                    <button
                      type="button"
                      onClick={() => select(trimmed)}
                      className="w-full min-h-11 text-left px-3 py-2 text-sm text-blue-300 hover:bg-gray-700 active:bg-gray-600"
                    >
                      Use "{trimmed}"
                    </button>
                  </li>
                )}
              </ul>
            )}
          </div>

          {/* Role picker — shown after an exercise is selected */}
          {selectedName && (
            <div>
              <p className="text-sm text-gray-300 mb-2">How does it work {muscle}?</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  aria-pressed={role === 'primary'}
                  onClick={() => { setRole('primary'); setError(''); }}
                  className={`flex-1 h-12 rounded-xl text-sm border ${
                    role === 'primary'
                      ? 'bg-orange-700 border-orange-700 text-white'
                      : 'border-gray-700 text-gray-400 hover:border-gray-500'
                  }`}
                >
                  Main muscle
                </button>
                <button
                  type="button"
                  aria-pressed={role === 'secondary'}
                  onClick={() => { setRole('secondary'); setError(''); }}
                  className={`flex-1 h-12 rounded-xl text-sm border ${
                    role === 'secondary'
                      ? 'bg-blue-700 border-blue-700 text-white'
                      : 'border-gray-700 text-gray-400 hover:border-gray-500'
                  }`}
                >
                  Helping muscle
                </button>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Main = {muscle} does most of the work. Helping = it assists another muscle.
              </p>
            </div>
          )}

          {/* Movement pattern — only for new strength exercises */}
          {selectedName && isNew && mode === 'strength' && (
            <div>
              <p className="text-sm text-gray-300 mb-2">What type of movement is it?</p>
              <div className="flex flex-wrap gap-2">
                {STRENGTH_PATTERNS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={pattern === p}
                    onClick={() => setPattern(p)}
                    className={`px-4 h-11 rounded-full text-sm border ${
                      pattern === p
                        ? 'bg-white text-gray-900 border-white'
                        : 'border-gray-700 text-gray-400 hover:border-gray-500'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && <p role="alert" className="text-sm text-red-300">{error}</p>}

          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 h-12 text-base text-gray-400 border border-gray-700 rounded-xl hover:border-gray-500"
            >
              Cancel
            </button>
            <button
              onClick={handleAdd}
              disabled={saving || !selectedName}
              className="flex-1 h-12 text-base font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-xl disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Add'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
