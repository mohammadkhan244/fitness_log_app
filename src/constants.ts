import type { Category, Cause, DayStatus, Domain, Equipment, JointType, Side, Unit } from './types';

// Single source for every dropdown. Each value must exist as a Notion option.
export const CATEGORIES: Category[] = [
  'Fast Tempo', 'Slow Tempo', 'Skills', 'Guardian', 'Benchmark', 'Rest/Chaos', 'General', 'Cardio', 'Overcoming Isometric',
];
export const EQUIPMENTS: Equipment[] = [
  'Bodyweight', 'Dumbbell', 'Kettlebell', 'Sandbag', 'Weighted Backpack', 'Machine/Cable', 'Barbell', 'None',
];
export const DOMAINS: Domain[] = ['Gym', 'Home', 'Hotel', 'Outdoor'];
export const DAY_STATUSES: DayStatus[] = ['Full', 'Reduced', 'Chaos-absorption', 'Rest-on-signal'];
export const CAUSES: Cause[] = ['Work', 'Sleep', 'Travel', 'Signal', 'Other'];
export const JOINTS: JointType[] = ['Elbow', 'Knee', 'Hip', 'Shoulder', 'Ankle', 'Other'];
export const SIDES: Side[] = ['Both', 'Left', 'Right', 'Each'];

export const UNIT_GROUPS: Array<{ label: string; units: Array<{ value: Unit; label: string }> }> = [
  { label: 'Reps', units: [
    { value: 'reps', label: 'reps' },
    { value: 'reps_per_leg', label: 'reps/leg' },
    { value: 'reps_total', label: 'total reps' },
  ] },
  { label: 'Time', units: [
    { value: 'seconds', label: 'seconds' },
    { value: 'minutes', label: 'minutes' },
  ] },
  { label: 'Distance', units: [
    { value: 'miles', label: 'miles' },
    { value: 'km', label: 'km' },
    { value: 'meters', label: 'meters' },
  ] },
];

/** Readable unit, safe for any value found in old rows. */
export function unitLabel(unit: string | undefined): string {
  if (!unit || unit === 'none') return '';
  for (const g of UNIT_GROUPS) {
    const hit = g.units.find((u) => u.value === unit);
    if (hit) return hit.label;
  }
  return unit;
}
