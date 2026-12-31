import { useId, useState } from 'react';
import { CATEGORIES, EQUIPMENTS, JOINTS, SIDES, UNIT_GROUPS, unitLabel } from '../constants';
import type { Category, Equipment, JointType, Side, Unit } from '../types';
import { describeLastTime, formatDay, type LastTime, type RowErrors } from '../utils/logEntry';
import Autocomplete from './Autocomplete';

export interface SetLine {
  reps: string;
  load: string;
}

export interface RowState {
  key: string;
  exercise: string;
  category: Category | '';
  equipment: Equipment | '';
  sets: string;
  reps: string;
  unit: Unit;
  load: string;        // weight in lbs, separate from rep value
  jointAngle: string;  // degrees — only used when category = 'Overcoming Isometric'
  joint: JointType | ''; // joint type for angle
  side: Side | '';     // optional: which side(s)
  rpe: string;         // optional: RPE 1–10
  notes: string;
  /** Category came from your history, not from you, so it may still be replaced. */
  prefilled?: boolean;
  /** Present when the user has chosen different weight or reps per set. */
  perSetLines?: SetLine[];
}

interface Props {
  row: RowState;
  index: number;
  exerciseNames: string[];
  lastTime: LastTime | null;
  errors: RowErrors;
  canRemove: boolean;
  onChange: (patch: Partial<RowState>) => void;
  onRemove: () => void;
  autoFocus?: boolean;
}

const fieldCls =
  'w-full bg-gray-800 border border-gray-700 rounded-lg px-3 h-11 text-base text-gray-100 placeholder-gray-500 focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 aria-[invalid=true]:border-red-400';

export default function ExerciseRow({
  row, index, exerciseNames, lastTime, errors, canRemove, onChange, onRemove, autoFocus,
}: Props) {
  const id = useId();
  const isometric = row.category === 'Overcoming Isometric';
  const extras = [
    row.side, row.rpe && `RPE ${row.rpe}`, row.notes && 'notes',
  ].filter(Boolean).join(', ');
  const [showMore, setShowMore] = useState(!!extras);

  const isNew = row.exercise.trim().length > 2 && !lastTime &&
    !exerciseNames.some((n) => n.toLowerCase() === row.exercise.trim().toLowerCase());

  function repeatLast(l: LastTime) {
    if (l.setLines) {
      onChange({
        category: l.category || row.category,
        equipment: l.equipment ?? row.equipment,
        sets: String(l.sets),
        unit: l.unit && l.unit !== 'none' ? l.unit : row.unit,
        perSetLines: l.setLines.map((s) => ({
          reps: s.value != null ? String(s.value) : '',
          load: s.load != null ? String(s.load) : '',
        })),
      });
    } else {
      onChange({
        category: l.category || row.category,
        equipment: l.equipment ?? row.equipment,
        sets: String(l.sets),
        reps: l.value != null ? String(l.value) : '',
        unit: l.unit && l.unit !== 'none' ? l.unit : row.unit,
        load: l.load != null ? String(l.load) : '',
      });
    }
  }

  function switchToPerSet() {
    const count = Math.max(1, Number(row.sets) || 1);
    onChange({
      perSetLines: Array.from({ length: count }, () => ({ reps: row.reps, load: row.load })),
    });
  }

  function switchToUniform() {
    const lines = row.perSetLines ?? [];
    const allSame = lines.every((l) => l.reps === lines[0]?.reps && l.load === lines[0]?.load);
    if (!allSame) {
      if (!window.confirm('The sets have different numbers. Switching back will remove them. Continue?')) return;
    }
    onChange({
      sets: String(lines.length || 1),
      reps: lines[0]?.reps ?? '',
      load: lines[0]?.load ?? '',
      perSetLines: undefined,
    });
  }

  function addSetLine() {
    const lines = row.perSetLines ?? [];
    const last = lines[lines.length - 1] ?? { reps: row.reps, load: row.load };
    onChange({ perSetLines: [...lines, { ...last }] });
  }

  function removeSetLine(i: number) {
    onChange({ perSetLines: (row.perSetLines ?? []).filter((_, idx) => idx !== i) });
  }

  function updateSetLine(i: number, field: 'reps' | 'load', value: string) {
    onChange({
      perSetLines: (row.perSetLines ?? []).map((l, idx) =>
        idx === i ? { ...l, [field]: value } : l,
      ),
    });
  }

  return (
    <section
      aria-label={row.exercise.trim() || `Exercise ${index + 1}`}
      className="bg-gray-900 border border-gray-800 rounded-2xl p-4 space-y-3"
    >
      <div>
        <div className="flex items-center justify-between mb-1">
          <label htmlFor={`${id}-ex`} className="text-sm text-gray-300">Exercise</label>
          {canRemove && (
            <button
              type="button"
              onClick={onRemove}
              aria-label={`Remove ${row.exercise.trim() || `exercise ${index + 1}`}`}
              className="-my-2 -mr-2 h-11 px-2 text-sm text-gray-400 hover:text-red-300"
            >
              Remove
            </button>
          )}
        </div>
        <Autocomplete
          id={`${id}-ex`}
          value={row.exercise}
          onChange={(v) => onChange({ exercise: v })}
          options={exerciseNames}
          placeholder="Search or type a new one"
          autoFocus={autoFocus}
          invalid={!!errors.exercise}
          describedBy={errors.exercise ? `${id}-ex-err` : undefined}
        />
        <FieldError id={`${id}-ex-err`} message={errors.exercise} />

        {lastTime && (
          <div className="mt-2 flex items-center gap-3 rounded-lg bg-gray-800/60 pl-3">
            <p className="flex-1 min-w-0 text-sm text-gray-300">
              Last time: <span className="text-gray-100">{describeLastTime(lastTime)}</span>
              <span className="text-gray-400"> · {formatDay(lastTime.date)}</span>
            </p>
            <button
              type="button"
              onClick={() => repeatLast(lastTime)}
              className="h-11 px-3 text-sm font-medium text-blue-300 hover:text-blue-200 flex-shrink-0"
            >
              Repeat
            </button>
          </div>
        )}
        {isNew && (
          <p className="mt-2 text-sm text-gray-400">New exercise. It'll be saved to your list.</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Category" htmlFor={`${id}-cat`}>
          <select
            id={`${id}-cat`}
            value={row.category}
            aria-invalid={!!errors.category}
            aria-describedby={errors.category ? `${id}-cat-err` : undefined}
            onChange={(e) => onChange({ category: e.target.value as Category })}
            className={fieldCls}
          >
            <option value="">Choose…</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Equipment" htmlFor={`${id}-eq`}>
          <select
            id={`${id}-eq`}
            value={row.equipment}
            onChange={(e) => onChange({ equipment: e.target.value as Equipment })}
            className={fieldCls}
          >
            <option value="">Not set</option>
            {EQUIPMENTS.map((eq) => <option key={eq}>{eq}</option>)}
          </select>
        </Field>
      </div>
      <FieldError id={`${id}-cat-err`} message={errors.category} />

      {row.perSetLines ? (
        <div className="space-y-2">
          <Field label="Unit" htmlFor={`${id}-unit`}>
            <select
              id={`${id}-unit`}
              value={row.unit}
              onChange={(e) => onChange({ unit: e.target.value as Unit })}
              className={`${fieldCls} px-2`}
            >
              <UnitOptions current={row.unit} />
            </select>
          </Field>

          <div className="flex gap-2 px-0.5">
            <span className="w-10 flex-shrink-0" />
            <span className="flex-1 text-sm text-gray-400">Amount</span>
            <span className="w-16 text-sm text-gray-400 text-center">Lbs</span>
            <span className="w-8 flex-shrink-0" />
          </div>

          {row.perSetLines.map((line, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="w-10 flex-shrink-0 text-sm text-gray-400">Set {i + 1}</span>
              <input
                type="number" inputMode="decimal" min="0" step="any"
                value={line.reps}
                onChange={(e) => updateSetLine(i, 'reps', e.target.value)}
                aria-label={`Set ${i + 1} amount`}
                aria-invalid={!!errors.reps}
                className={`${fieldCls} flex-1 px-1 text-center`}
              />
              <input
                type="number" inputMode="decimal" min="0" step="any" placeholder="–"
                value={line.load}
                onChange={(e) => updateSetLine(i, 'load', e.target.value)}
                aria-label={`Set ${i + 1} lbs`}
                className={`${fieldCls} w-16 px-1 text-center`}
              />
              <button
                type="button"
                onClick={() => removeSetLine(i)}
                aria-label={`Remove set ${i + 1}`}
                disabled={row.perSetLines!.length <= 1}
                className="w-8 flex-shrink-0 h-11 text-gray-400 hover:text-red-300 disabled:invisible text-lg leading-none"
              >
                ×
              </button>
            </div>
          ))}
          <FieldError message={errors.reps} />

          <div className="flex gap-4">
            <button
              type="button"
              onClick={addSetLine}
              className="h-11 text-sm text-blue-300 hover:text-blue-200"
            >
              Add set
            </button>
            <button
              type="button"
              onClick={switchToUniform}
              className="h-11 text-sm text-gray-400 hover:text-gray-200"
            >
              Same for all sets
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-[3.5rem_1fr_6.75rem_4.5rem] gap-2">
            <Field label="Sets" htmlFor={`${id}-sets`}>
              <input
                id={`${id}-sets`} type="number" inputMode="numeric" min="1" placeholder="1"
                value={row.sets}
                aria-invalid={!!errors.sets}
                onChange={(e) => onChange({ sets: e.target.value })}
                className={`${fieldCls} px-1 text-center`}
              />
            </Field>
            <Field label="Amount" htmlFor={`${id}-val`}>
              <input
                id={`${id}-val`} type="number" inputMode="decimal" min="0" step="any"
                value={row.reps}
                aria-invalid={!!errors.reps}
                onChange={(e) => onChange({ reps: e.target.value })}
                className={`${fieldCls} px-1 text-center`}
              />
            </Field>
            <Field label="Unit" htmlFor={`${id}-unit`}>
              <select
                id={`${id}-unit`}
                value={row.unit}
                onChange={(e) => onChange({ unit: e.target.value as Unit })}
                className={`${fieldCls} px-2`}
              >
                <UnitOptions current={row.unit} />
              </select>
            </Field>
            <Field label="Lbs" htmlFor={`${id}-load`}>
              <input
                id={`${id}-load`} type="number" inputMode="decimal" min="0" step="any" placeholder="–"
                value={row.load}
                onChange={(e) => onChange({ load: e.target.value })}
                className={`${fieldCls} px-1 text-center`}
              />
            </Field>
          </div>
          <FieldError message={errors.sets ?? errors.reps} />
          <button
            type="button"
            onClick={switchToPerSet}
            className="h-11 -my-1 text-sm text-blue-300 hover:text-blue-200"
          >
            Different weight or reps per set
          </button>
        </>
      )}

      {isometric && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Joint" htmlFor={`${id}-joint`}>
            <select
              id={`${id}-joint`}
              value={row.joint}
              onChange={(e) => onChange({ joint: e.target.value as JointType | '' })}
              className={fieldCls}
            >
              <option value="">Not set</option>
              {JOINTS.map((j) => <option key={j}>{j}</option>)}
            </select>
          </Field>
          <Field label="Angle (degrees)" htmlFor={`${id}-angle`}>
            <input
              id={`${id}-angle`} type="number" inputMode="numeric" min="0" max="360"
              value={row.jointAngle}
              onChange={(e) => onChange({ jointAngle: e.target.value })}
              className={fieldCls}
            />
          </Field>
        </div>
      )}

      <button
        type="button"
        aria-expanded={showMore}
        onClick={() => setShowMore((v) => !v)}
        className="h-11 -my-1 text-sm text-blue-300 hover:text-blue-200"
      >
        {showMore ? 'Hide details' : `Add side, RPE or notes${extras ? ` (${extras})` : ''}`}
      </button>

      {showMore && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Side" htmlFor={`${id}-side`}>
              <select
                id={`${id}-side`}
                value={row.side}
                onChange={(e) => onChange({ side: e.target.value as Side | '' })}
                className={fieldCls}
              >
                <option value="">Not set</option>
                {SIDES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="RPE (1–10)" htmlFor={`${id}-rpe`}>
              <input
                id={`${id}-rpe`} type="number" inputMode="numeric" min="1" max="10"
                value={row.rpe}
                aria-invalid={!!errors.rpe}
                onChange={(e) => onChange({ rpe: e.target.value })}
                className={fieldCls}
              />
            </Field>
          </div>
          <FieldError message={errors.rpe} />
          <Field label="Notes" htmlFor={`${id}-notes`}>
            <input
              id={`${id}-notes`} type="text"
              value={row.notes}
              onChange={(e) => onChange({ notes: e.target.value })}
              placeholder={isometric && /^(Wrist|Ankle)/i.test(row.exercise) ? 'PAILs or RAILs?' : 'How did it feel?'}
              className={fieldCls}
            />
          </Field>
        </div>
      )}
    </section>
  );
}

/** Unit options, plus the current value when an old row uses one we no longer offer. */
export function UnitOptions({ current }: { current?: string }) {
  const known = UNIT_GROUPS.some((g) => g.units.some((u) => u.value === current));
  return (
    <>
      {current && !known && <option value={current}>{unitLabel(current) || 'no unit'}</option>}
      {UNIT_GROUPS.map((g) => (
        <optgroup key={g.label} label={g.label}>
          {g.units.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
        </optgroup>
      ))}
    </>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className="block text-sm text-gray-300 mb-1 truncate">{label}</label>
      {children}
    </div>
  );
}

function FieldError({ id, message }: { id?: string; message?: string }) {
  if (!message) return null;
  return <p id={id} role="alert" className="mt-1 text-sm text-red-300">{message}</p>;
}
