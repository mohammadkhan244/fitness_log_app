import type { BodyMapData, Muscle } from '../hooks/useBodyMap';
import { MUSCLE_LIST } from '../hooks/useBodyMap';
import { useCapabilities } from '../hooks/useCapabilities';
import type { CapabilityResult } from '../hooks/useCapabilities';
import type { DashboardData } from '../hooks/useDashboardData';

// Capability IDs that, when Demonstrated or Confirmed Transfer, suppress a
// specific neglected-structural-muscle Tip card in Training Insights.
// Only add entries here when the capability directly validates the claim the
// Tip card makes — not for incidental coverage.
const CAPABILITY_SUPPRESSES: Partial<Record<string, Muscle[]>> = {
  'pulling-tendon-capacity': ['Forearms'],
  // Forearms: pull-up being Demonstrated means grip held — the "caps pulling
  // strength" claim in the Low Forearms Tip is directly contradicted.
};

function buildSuppressedMuscles(capabilities: CapabilityResult[]): Set<Muscle> {
  const proven = new Set(
    capabilities
      .filter((r) => r.status === 'demonstrated' || r.status === 'confirmed-transfer')
      .map((r) => r.capability.id),
  );
  const suppressed = new Set<Muscle>();
  for (const [capId, muscles] of Object.entries(CAPABILITY_SUPPRESSES)) {
    if (proven.has(capId) && muscles) muscles.forEach((m) => suppressed.add(m));
  }
  return suppressed;
}

interface Props {
  bodyMap: BodyMapData;
  dashboard: DashboardData;
}

type Priority = 'high' | 'medium' | 'low' | 'good';

interface Suggestion {
  priority: Priority;
  title: string;
  detail: string;
  alterEgoLine: string;
  muscles: Muscle[];
  exercises?: string[];
}

const SUGGESTED_EXERCISES: Partial<Record<Muscle, string[]>> = {
  Shoulders:    ['Handstand practice', 'Pike push-ups', 'OHP / Sandbag military press'],
  Chest:        ['Dips', 'Push-up variations', 'Slow dips'],
  Triceps:      ['Dip bar tricep extensions', 'Tricep pushdowns', 'Diamond push-ups'],
  Biceps:       ['Pull-ups', 'Chinups', 'TRX / ring rows'],
  Forearms:     ['Dead hang L-sit', 'Farmer carries', 'Dead hangs'],
  Core:         ['Hollow body holds', 'L-sit hold', 'Planks', 'Russian twists'],
  Lats:         ['Pull-ups (weighted)', 'Lat pulldowns', 'Ring rows'],
  'Upper Back': ['Full body inverted rows', 'Cable rows', 'TRX rows'],
  Traps:        ['Face pulls', 'Band pull-aparts', 'Shrugs'],
  'Rear Delts': ['Reverse flys', 'Face pulls', 'Band pull-aparts'],
  'Lower Back': ['Jefferson curl', 'Good mornings', 'Bird dog', 'Superman'],
  'Hip Flexors':['Psoas leg raises', 'Hanging knee raises', 'Mountain climbers'],
  Glutes:       ['Single-leg glute bridges', 'Bulgarian split squats', 'Hip thrusts'],
  Quads:        ['Squats', 'Bulgarian split squats', 'Sissy squats', 'Lunges'],
  Hamstrings:   ['Nordic curls', 'Single-leg RDLs', 'Lying / band leg curls'],
  Calves:       ['Calf raises', 'Single-leg calf raises', 'Jump rope', 'Sprint protocol'],
};

// One-sentence alter-ego lines, keyed by the muscle for neglected-structural section
const NEGLECTED_ALTER_EGO: Partial<Record<Muscle, (sets: number, pctOfAvg: number) => string>> = {
  'Lower Back': (sets, pctOfAvg) =>
    `Your lower back got ${sets} sets — ${pctOfAvg}% of your average muscle. It supports your spine on every lift. When it's weak, force goes into your joints instead of moving the weight.`,
  'Rear Delts': (sets, pctOfAvg) =>
    `The backs of your shoulders got ${sets} sets — ${pctOfAvg}% of your average muscle. They stabilize your shoulder joint. Without enough of this work, shoulder pain creeps in over time. Easy fix now, big problem if ignored.`,
  Calves: (sets, pctOfAvg) =>
    `Your calves got ${sets} sets — ${pctOfAvg}% of your average muscle. Tendons (the cords that attach muscles to bone) adapt slower than muscle — about 8–12 weeks behind. Consistent calf work now pays off in better spring and jump power later.`,
  Forearms: (sets, pctOfAvg) =>
    `Your forearms got ${sets} sets — ${pctOfAvg}% of your average muscle. Your grip connects everything. No matter how strong your back and biceps are, weak forearms limit how much of that strength you can actually use on pulls and carries.`,
};

function generateSuggestions(
  muscleSets: Map<Muscle, number>,
  totalSets: number,
  suppressed: Set<Muscle> = new Set(),
): Suggestion[] {
  const suggestions: Suggestion[] = [];
  if (totalSets === 0) return suggestions;

  const volumeByMuscle = MUSCLE_LIST.map((m) => ({ m, sets: muscleSets.get(m) ?? 0 }));
  const trained = volumeByMuscle.filter((x) => x.sets > 0);
  const avg = trained.length > 0 ? trained.reduce((s, x) => s + x.sets, 0) / trained.length : 0;

  // ── 1. Never trained ────────────────────────────────────────────────────────
  const untrained = volumeByMuscle.filter((x) => x.sets === 0).map((x) => x.m);
  if (untrained.length > 0) {
    const structural: Muscle[] = ['Lower Back', 'Rear Delts', 'Traps', 'Hamstrings', 'Hip Flexors'];
    const highPriority = untrained.filter((m) => structural.includes(m));
    if (highPriority.length > 0) {
      suggestions.push({
        priority: 'high',
        title: `${highPriority.length} structural group${highPriority.length > 1 ? 's' : ''} with no data`,
        detail: highPriority.join(', '),
        alterEgoLine: `Across ${totalSets} total sets, ${highPriority.join(' and ')} ${highPriority.length === 1 ? 'has' : 'have'} never been trained. Tendons (the tissue connecting muscles to bones) adapt 8–12 weeks slower than muscle. That gap quietly grows until something gives.`,
        muscles: highPriority,
        exercises: highPriority.flatMap((m) => (SUGGESTED_EXERCISES[m] ?? []).slice(0, 1)),
      });
    }
    const rest = untrained.filter((m) => !structural.includes(m));
    if (rest.length > 0) {
      suggestions.push({
        priority: 'medium',
        title: `${rest.length} muscle group${rest.length > 1 ? 's' : ''} with no sets logged`,
        detail: rest.join(', '),
        alterEgoLine: `${rest.length} muscle group${rest.length > 1 ? 's' : ''} with zero sets logged across ${totalSets} total. A balanced body trains every area.`,
        muscles: rest,
      });
    }
  }

  // ── 2. Push / Pull balance ───────────────────────────────────────────────────
  const pushMuscles: Muscle[] = ['Chest', 'Triceps', 'Shoulders'];
  const pullMuscles: Muscle[] = ['Lats', 'Upper Back', 'Biceps', 'Rear Delts'];
  const pushSets = pushMuscles.reduce((s, m) => s + (muscleSets.get(m) ?? 0), 0);
  const pullSets = pullMuscles.reduce((s, m) => s + (muscleSets.get(m) ?? 0), 0);

  if (pushSets > 0 && pullSets > 0) {
    const ratio = pushSets / pullSets;
    if (ratio > 1.4) {
      suggestions.push({
        priority: 'high',
        title: `Push-heavy: ${ratio.toFixed(1)}× more push than pull`,
        detail: `Push: ${pushSets} sets · Pull: ${pullSets} sets. Heavy push-dominant training strains shoulder joints over time.`,
        alterEgoLine: `At ${ratio.toFixed(1)}× (${pushSets} push vs ${pullSets} pull sets), you're pushing far more than pulling. The muscles in front are growing faster than the ones in back can support. This often leads to shoulder pain over time.`,
        muscles: ['Lats', 'Upper Back', 'Rear Delts'],
        exercises: ['Pull-ups (weighted)', 'Full body inverted rows', 'Face pulls', 'Ring rows'],
      });
    } else if (ratio < 0.7) {
      suggestions.push({
        priority: 'medium',
        title: `Pull-heavy: ${(1 / ratio).toFixed(1)}× more pull than push`,
        detail: `Pull: ${pullSets} sets · Push: ${pushSets} sets. Balance with more pressing work.`,
        alterEgoLine: `At ${(1 / ratio).toFixed(1)}× (${pullSets} pull vs ${pushSets} push sets), you're pulling more than pushing. Add more pressing exercises to stay balanced.`,
        muscles: ['Chest', 'Triceps', 'Shoulders'],
        exercises: ['Dips', 'Push-up variations', 'OHP / Pike push-ups'],
      });
    } else {
      suggestions.push({
        priority: 'good',
        title: `Push/pull ratio looks solid (${ratio.toFixed(1)}×)`,
        detail: `Push: ${pushSets} sets · Pull: ${pullSets} sets. Stay within 0.7–1.4× range.`,
        alterEgoLine: `A ${ratio.toFixed(1)}× push/pull ratio means your front and back muscles are growing together. That's the goal.`,
        muscles: [...pushMuscles, ...pullMuscles],
      });
    }
  }

  // ── 3. Quad / Hamstring balance ──────────────────────────────────────────────
  const quadSets = muscleSets.get('Quads') ?? 0;
  const hamSets = muscleSets.get('Hamstrings') ?? 0;

  if (quadSets > 0 && hamSets > 0) {
    const ratio = quadSets / hamSets;
    if (ratio > 2) {
      suggestions.push({
        priority: 'high',
        title: `Quad-dominant legs (${ratio.toFixed(1)}× quads vs hamstrings)`,
        detail: `Quads: ${quadSets} sets · Hamstrings: ${hamSets} sets. This ratio is a common cause of knee and lower-back issues.`,
        alterEgoLine: `At ${ratio.toFixed(1)}× (${quadSets} quad vs ${hamSets} hamstring sets), your front thigh is way ahead of the back. This is a common cause of knee and lower-back problems. Add more hamstring work.`,
        muscles: ['Hamstrings', 'Lower Back'],
        exercises: ['Nordic curls', 'Single-leg RDLs', 'Good mornings', 'Band leg curls'],
      });
    } else if (ratio < 0.6) {
      suggestions.push({
        priority: 'medium',
        title: `Hamstring-dominant legs`,
        detail: `Hamstrings: ${hamSets} sets · Quads: ${quadSets} sets. Add more squat variations.`,
        alterEgoLine: `At ${(1 / ratio).toFixed(1)}× (${hamSets} hamstring vs ${quadSets} quad sets), your hamstrings are ahead. Add squats or lunges to balance it out.`,
        muscles: ['Quads'],
        exercises: ['Bulgarian split squats', 'Squats', 'Sissy squats'],
      });
    } else {
      suggestions.push({
        priority: 'good',
        title: 'Quad/hamstring balance is healthy',
        detail: `Quads: ${quadSets} · Hamstrings: ${hamSets} sets.`,
        alterEgoLine: `Quad/hamstring ratio ${ratio.toFixed(1)}× (${quadSets} quad vs ${hamSets} hamstring sets) — balanced. That translates directly into better jumps and sprints.`,
        muscles: ['Quads', 'Hamstrings'],
      });
    }
  }

  // ── 4. Posterior chain ───────────────────────────────────────────────────────
  const posteriorMuscles: Muscle[] = ['Lower Back', 'Glutes', 'Hamstrings'];
  const posteriorSets = posteriorMuscles.reduce((s, m) => s + (muscleSets.get(m) ?? 0), 0);
  const anteriorMuscles: Muscle[] = ['Quads', 'Core', 'Chest'];
  const anteriorSets = anteriorMuscles.reduce((s, m) => s + (muscleSets.get(m) ?? 0), 0);

  if (posteriorSets > 0 && anteriorSets > posteriorSets * 2.5) {
    const paRatio = anteriorSets / posteriorSets;
    suggestions.push({
      priority: 'medium',
      title: 'Weak posterior chain relative to anterior',
      detail: `Anterior (quads/core/chest): ${anteriorSets} sets · Posterior (hamstrings/glutes/lower back): ${posteriorSets} sets.`,
      alterEgoLine: `Your front muscles (quads, core, chest) are ${paRatio.toFixed(1)}× ahead of your back muscles (hamstrings, glutes, lower back) — ${anteriorSets} vs ${posteriorSets} sets. Add more work for your back half to stay balanced.`,
      muscles: ['Lower Back', 'Glutes', 'Hamstrings'],
      exercises: ['Jefferson curl', 'Single-leg glute bridges', 'Good mornings', 'Nordic curls'],
    });
  }

  // ── 5. Core volume ───────────────────────────────────────────────────────────
  const coreSets = (muscleSets.get('Core') ?? 0) + (muscleSets.get('Hip Flexors') ?? 0);
  const corePct = totalSets > 0 ? coreSets / totalSets : 0;

  if (trained.length > 4 && corePct < 0.06) {
    suggestions.push({
      priority: 'medium',
      title: 'Low core work',
      detail: `Core + Hip Flexors are ${Math.round(corePct * 100)}% of total sets — below the 6–10% range typical for calisthenics.`,
      alterEgoLine: `Your core got ${Math.round(corePct * 100)}% of total sets — below the 6–10% that works for most people. A weak core makes every other exercise less effective. Everything runs through your midsection.`,
      muscles: ['Core', 'Hip Flexors'],
      exercises: ['Hollow body holds', 'L-sit hold', 'Planks', 'Dragon flag progressions'],
    });
  }

  // ── 6. Neglected structural muscles ─────────────────────────────────────────
  const neglected: Array<{ m: Muscle; threshold: number }> = [
    { m: 'Lower Back', threshold: avg * 0.25 },
    { m: 'Rear Delts',  threshold: avg * 0.2 },
    { m: 'Calves',      threshold: avg * 0.2 },
    { m: 'Forearms',    threshold: avg * 0.15 },
  ];

  for (const { m, threshold } of neglected) {
    const sets = muscleSets.get(m) ?? 0;
    if (sets > 0 && sets < threshold && !suppressed.has(m)) {
      const pctOfAvg = Math.round((sets / avg) * 100);
      const egoFn = NEGLECTED_ALTER_EGO[m];
      suggestions.push({
        priority: 'low',
        title: `Low ${m} volume (${sets} sets)`,
        detail: `Only ${pctOfAvg}% of your average muscle. Easy to skip — big impact if you do.`,
        alterEgoLine: egoFn
          ? egoFn(sets, pctOfAvg)
          : `${m} got ${sets} sets — ${pctOfAvg}% of your average muscle. This area supports many of your other exercises. A gap here holds everything back.`,
        muscles: [m],
        exercises: (SUGGESTED_EXERCISES[m] ?? []).slice(0, 2),
      });
    }
  }

  return suggestions;
}

const PRIORITY_STYLE: Record<Priority, { badge: string; border: string; label: string }> = {
  high:   { badge: 'bg-red-900/60 text-red-300',    border: 'border-red-900/50',    label: 'Fix' },
  medium: { badge: 'bg-amber-900/60 text-amber-300', border: 'border-amber-900/50', label: 'Watch' },
  low:    { badge: 'bg-gray-800 text-gray-400',      border: 'border-gray-800',      label: 'Tip' },
  good:   { badge: 'bg-green-900/60 text-green-300', border: 'border-green-900/50', label: '✓ Good' },
};

export default function InsightsTab({ bodyMap, dashboard }: Props) {
  const { muscleSets } = bodyMap;
  const capabilities = useCapabilities();
  const suppressed = buildSuppressedMuscles(capabilities);

  if (dashboard.loading) {
    return <p className="text-xs text-gray-400 py-4 text-center">Loading…</p>;
  }
  if (dashboard.totalSets === 0) {
    return (
      <p className="text-xs text-gray-400 py-4 text-center">
        No data yet. Log a session or sync from Notion to see your insights.
      </p>
    );
  }

  const suggestions = generateSuggestions(muscleSets, dashboard.totalSets, suppressed);

  return (
    <div className="space-y-3">
      <p className="text-xs text-gray-400">
        Based on {dashboard.totalSets.toLocaleString()} sets across {dashboard.weeks.filter(w => w.totalSets > 0).length} weeks.
      </p>

      {suggestions.map((s, i) => {
        const style = PRIORITY_STYLE[s.priority];
        return (
          <div key={i} className={`border rounded-xl p-4 space-y-2 ${style.border}`}>
            <div className="flex items-start gap-2">
              <span className={`text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0 mt-0.5 ${style.badge}`}>
                {style.label}
              </span>
              <span className="text-sm font-medium text-gray-200">{s.title}</span>
            </div>
            <p className="text-xs text-gray-400 leading-relaxed">{s.detail}</p>
            {/* Alter-ego connection line */}
            <p className="text-xs text-indigo-400/80 leading-relaxed border-l-2 border-indigo-900/60 pl-2">
              {s.alterEgoLine}
            </p>
            {s.exercises && s.exercises.length > 0 && (
              <div>
                <p className="text-xs text-gray-400 mb-1">Try:</p>
                <div className="flex flex-wrap gap-1">
                  {s.exercises.map((ex) => (
                    <span key={ex} className="text-xs bg-gray-800 text-gray-300 rounded-lg px-2 py-1">
                      {ex}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {s.muscles.length > 0 && s.priority !== 'good' && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {s.muscles.map((m) => (
                  <span key={m} className="text-xs text-gray-400 bg-gray-900 rounded px-1.5 py-0.5">
                    {m}
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      })}

      {suggestions.length === 0 && (
        <div className="border border-green-900/50 rounded-xl p-4 space-y-1">
          <p className="text-sm text-green-300 font-medium">Training looks balanced</p>
          <p className="text-xs text-gray-400">No major gaps across {dashboard.totalSets.toLocaleString()} sets. Keep logging to get sharper feedback.</p>
        </div>
      )}
    </div>
  );
}
