import { useState } from 'react';
import { MUSCLE_LIST, type Muscle } from '../hooks/useBodyMap';
import { useExerciseMuscleOverrides } from '../hooks/useExerciseMuscleOverrides';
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
    new Set(suggestion?.primaryMuscles ?? []),
  );
  const [secondary, setSecondary] = useState<Set<Muscle>>(
    new Set(suggestion?.secondaryMuscles ?? []),
  );
  const [pattern, setPattern] = useState<MovementPattern>(
    suggestion?.movementPattern ?? 'other',
  );
  const [saving, setSaving] = useState(false);

  const { addOverride } = useExerciseMuscleOverrides();

  function toggleMuscle(
    muscle: Muscle,
    set: Set<Muscle>,
    setFn: React.Dispatch<React.SetStateAction<Set<Muscle>>>,
  ) {
    setFn((prev) => {
      const next = new Set(prev);
      if (next.has(muscle)) next.delete(muscle);
      else next.add(muscle);
      return next;
    });
  }

  async function handleSave() {
    if (primary.size === 0 && secondary.size === 0) return;
    setSaving(true);
    await addOverride({
      displayName: exerciseName,
      primaryMuscles: Array.from(primary),
      secondaryMuscles: Array.from(secondary),
      movementPattern: pattern,
    });
    setSaving(false);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-40 bg-black/60 flex flex-col justify-end"
      onClick={onClose}
    >
      <div
        className="bg-gray-900 rounded-t-2xl max-h-[90vh] overflow-auto"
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
              {suggestion && (
                <span className="text-xs text-amber-500">suggested — review before saving</span>
              )}
              {suggestion?.confidence === 'L' && (
                <span className="text-xs text-yellow-500 block mt-0.5">low confidence — review carefully</span>
              )}
            </div>
            <button onClick={onClose} className="text-gray-500 hover:text-gray-300 text-xl leading-none">×</button>
          </div>

          {/* Primary muscles */}
          <p className="text-xs font-medium text-gray-400 mb-2">
            Primary muscles <span className="text-gray-600">(full set credit)</span>
          </p>
          <MuscleGrid
            selected={primary}
            onToggle={(m) => toggleMuscle(m, primary, setPrimary)}
            activeClass="bg-orange-600 text-white"
          />

          {/* Secondary muscles */}
          <p className="text-xs font-medium text-gray-400 mt-4 mb-2">
            Secondary muscles <span className="text-gray-600">(0.5× credit)</span>
          </p>
          <MuscleGrid
            selected={secondary}
            onToggle={(m) => toggleMuscle(m, secondary, setSecondary)}
            activeClass="bg-blue-700 text-white"
          />

          {/* Movement pattern */}
          <p className="text-xs font-medium text-gray-400 mt-4 mb-2">Movement pattern</p>
          <div className="flex flex-wrap gap-2">
            {PATTERNS.map((p) => (
              <button
                key={p}
                onClick={() => setPattern(p)}
                className={`px-3 py-1 rounded-full text-xs border transition-colors ${
                  pattern === p
                    ? 'bg-white text-gray-900 border-white'
                    : 'border-gray-700 text-gray-400 hover:border-gray-500'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          {/* Actions */}
          <div className="flex gap-3 mt-6">
            <button
              onClick={onClose}
              className="flex-1 py-2.5 text-sm text-gray-400 border border-gray-700 rounded-xl hover:border-gray-500"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving || (primary.size === 0 && secondary.size === 0)}
              className="flex-1 py-2.5 text-sm font-medium bg-white text-gray-900 rounded-xl disabled:opacity-40"
            >
              {saving ? 'Saving…' : 'Save mapping'}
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
          onClick={() => onToggle(m)}
          className={`px-2 py-1.5 rounded-lg text-xs border transition-colors ${
            selected.has(m)
              ? activeClass + ' border-transparent'
              : 'border-gray-800 text-gray-500 hover:border-gray-600 hover:text-gray-300'
          }`}
        >
          {m}
        </button>
      ))}
    </div>
  );
}
