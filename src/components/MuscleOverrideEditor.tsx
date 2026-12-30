import { useEffect, useState } from 'react';
import { mapExerciseToMuscles, MUSCLE_LIST, type Muscle } from '../hooks/useBodyMap';
import { findMuscleOverride, saveMuscleOverride } from '../hooks/useExerciseMuscleOverrides';
import { normalizeExerciseName } from '../utils/normalizeExerciseName';
import { SUGGESTED_OVERRIDES } from '../data/suggestedMuscleOverrides';
import type { MovementPattern } from '../types';

const PATTERNS: MovementPattern[] = [
  'push', 'pull', 'hinge', 'squat', 'carry', 'rotate', 'mobility', 'stretching', 'other',
];

interface Props {
  exerciseName: string;
  onClose: () => void;
}

export default function MuscleOverrideEditor({ exerciseName, onClose }: Props) {
  const normalized = normalizeExerciseName(exerciseName);
  const suggestion = SUGGESTED_OVERRIDES[normalized];

  const [primary, setPrimary] = useState<Set<Muscle>>(
    new Set(suggestion?.primaryMuscles ?? mapExerciseToMuscles(exerciseName)),
  );
  const [secondary, setSecondary] = useState<Set<Muscle>>(
    new Set(suggestion?.secondaryMuscles ?? []),
  );
  const [pattern, setPattern] = useState<MovementPattern>(
    suggestion?.movementPattern ?? 'other',
  );
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState('');
  const [isMine, setIsMine] = useState(false);

  // Start from the mapping you saved before, if there is one.
  useEffect(() => {
    let cancelled = false;
    void findMuscleOverride(exerciseName).then((mine) => {
      if (!mine || cancelled) return;
      setPrimary(new Set(mine.primaryMuscles as Muscle[]));
      setSecondary(new Set(mine.secondaryMuscles as Muscle[]));
      setPattern(mine.movementPattern);
      setIsMine(true);
    });
    return () => { cancelled = true; };
  }, [exerciseName]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  /** A muscle is primary or secondary, never both (that would count it twice). */
  function toggle(muscle: Muscle, target: 'primary' | 'secondary') {
    setError('');
    const flip = (on: boolean) => (prev: Set<Muscle>) => {
      const next = new Set(prev);
      if (on && !next.has(muscle)) next.add(muscle);
      else next.delete(muscle);
      return next;
    };
    setPrimary(flip(target === 'primary'));
    setSecondary(flip(target === 'secondary'));
  }

  async function handleSave() {
    if (primary.size === 0) {
      setError('Pick at least one main muscle.');
      return;
    }
    setSaving(true);
    try {
      await saveMuscleOverride({
        displayName: exerciseName,
        primaryMuscles: Array.from(primary),
        secondaryMuscles: Array.from(secondary),
        movementPattern: pattern,
      });
      onClose();
    } catch (err) {
      console.error(err);
      setError("Couldn't save. Try again.");
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 bg-black/60 flex flex-col justify-end"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label={`Muscles for ${exerciseName}`}
        className="bg-gray-900 rounded-t-2xl max-h-[90vh] overflow-auto pb-[env(safe-area-inset-bottom)] w-full max-w-lg mx-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full bg-gray-700" />
        </div>

        <div className="px-4 pb-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-gray-100">{exerciseName}</h2>
              <p className="text-sm text-gray-400">
                {isMine
                  ? 'Your saved choice.'
                  : suggestion?.confidence === 'L'
                    ? "We're unsure about this one, so check it closely."
                    : primary.size > 0 ? 'Our suggestion. Change anything that looks off.' : 'Which muscles does it work?'}
              </p>
            </div>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-300 w-11 h-11 -mt-2 -mr-2 text-2xl leading-none" aria-label="Close">×</button>
          </div>

          {/* Primary muscles */}
          <p className="text-sm font-medium text-gray-300 mb-2">
            Main muscles <span className="text-gray-400">(each set counts fully)</span>
          </p>
          <MuscleGrid
            selected={primary}
            onToggle={(m) => toggle(m, 'primary')}
            activeClass="bg-orange-700 text-white"
          />

          {/* Secondary muscles */}
          <p className="text-sm font-medium text-gray-300 mt-4 mb-2">
            Helping muscles <span className="text-gray-400">(each set counts half)</span>
          </p>
          <MuscleGrid
            selected={secondary}
            onToggle={(m) => toggle(m, 'secondary')}
            activeClass="bg-blue-700 text-white"
          />

          {/* Movement pattern */}
          <p className="text-sm font-medium text-gray-300 mt-4 mb-2">Movement pattern</p>
          <div className="flex flex-wrap gap-2">
            {PATTERNS.map((p) => (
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

          {(pattern === 'mobility' || pattern === 'stretching') && (
            <p className="mt-2 text-sm text-gray-400">Shows on the mobility map instead of strength.</p>
          )}

          {error && <p role="alert" className="mt-4 text-sm text-red-300">{error}</p>}

          <div className="flex gap-3 mt-4">
            <button
              onClick={onClose}
              className="flex-1 h-12 text-base text-gray-400 border border-gray-700 rounded-xl hover:border-gray-500"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex-1 h-12 text-base font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-xl disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Save muscles'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function MuscleGrid({
  selected,
  onToggle,
  activeClass,
}: {
  selected: Set<Muscle>;
  onToggle: (m: Muscle) => void;
  activeClass: string;
}) {
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {MUSCLE_LIST.map((m) => (
        <button
          key={m}
          type="button"
          aria-pressed={selected.has(m)}
          onClick={() => onToggle(m)}
          className={`px-1 h-11 rounded-lg text-sm border ${
            selected.has(m)
              ? activeClass + ' border-transparent'
              : 'border-gray-800 text-gray-400 hover:border-gray-600 hover:text-gray-300'
          }`}
        >
          {m}
        </button>
      ))}
    </div>
  );
}
