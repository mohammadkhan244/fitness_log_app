import { useEffect, useState } from 'react';
import type { BodyMapData, Muscle } from '../../hooks/useBodyMap';
import MuscleOverrideEditor from '../MuscleOverrideEditor';
import AddExerciseToMuscle from '../AddExerciseToMuscle';

interface Props {
  strength: BodyMapData;
  mobility: BodyMapData;
  mode: Mode;
  onModeChange: (mode: Mode) => void;
}

type View = 'front' | 'back';
type Mode = 'strength' | 'mobility';

// ── Feedback computation (strength mode only) ─────────────────────────────────

interface Feedback {
  good: string | null;
  bad: string | null;
  capable: string | null;
}

function computeFeedback(
  muscle: Muscle,
  muscleSets: Map<Muscle, number>,
  total: number,
): Feedback {
  const sets = muscleSets.get(muscle) ?? 0;
  const p = total > 0 ? Math.round((sets / total) * 100) : 0;

  const pushSets = (['Chest', 'Shoulders', 'Triceps'] as Muscle[])
    .reduce((s, m) => s + (muscleSets.get(m) ?? 0), 0);
  const pullSets = (['Lats', 'Upper Back', 'Biceps', 'Rear Delts'] as Muscle[])
    .reduce((s, m) => s + (muscleSets.get(m) ?? 0), 0);
  const ppRatio = pullSets > 0 ? pushSets / pullSets : null;

  const quadSets = muscleSets.get('Quads') ?? 0;
  const hamSets = muscleSets.get('Hamstrings') ?? 0;
  const qhRatio = hamSets > 0 ? quadSets / hamSets : null;

  const coreSets = (muscleSets.get('Core') ?? 0) + (muscleSets.get('Hip Flexors') ?? 0);
  const corePct = total > 0 ? Math.round((coreSets / total) * 100) : 0;

  let good: string | null = null;
  let bad: string | null = null;
  let capable: string | null = null;

  switch (muscle) {
    case 'Rear Delts': {
      if (sets === 0) {
        bad = `No rear delt volume across ${total} total sets. Zero posterior shoulder stimulus while anterior chain keeps loading. Risk: shoulder impingement.`;
      } else if (ppRatio !== null && ppRatio > 1.4) {
        bad = `Push/pull is ${ppRatio.toFixed(1)}× — push volume has ${Math.round((ppRatio - 1) * 100)}% more sets than pull. Rear delts are the rotator cuff's primary check on anterior impingement. Risk: shoulder impingement.`;
      } else if (ppRatio !== null) {
        good = `Push/pull ratio ${ppRatio.toFixed(1)}× (${pushSets} push / ${pullSets} pull) — posterior shoulder is keeping pace with anterior load.`;
      }
      break;
    }

    case 'Shoulders': {
      if (ppRatio !== null && ppRatio > 1.4) {
        bad = `Push/pull ratio ${ppRatio.toFixed(1)}× — pressing volume outpaces posterior stabilization by ${Math.round((ppRatio - 1) * 100)}%. Risk: anterior shoulder impingement.`;
      } else if (ppRatio !== null && p >= 8) {
        good = `Push/pull ratio ${ppRatio.toFixed(1)}× and ${p}% volume share — overhead pressing strength is unlikely to be the handstand limiter. Scapular control and balance are.`;
      } else if (ppRatio !== null) {
        good = `Push/pull ratio ${ppRatio.toFixed(1)}× — shoulder complex is within the healthy 0.7–1.4× push/pull range.`;
      }
      break;
    }

    case 'Chest':
    case 'Triceps': {
      if (ppRatio !== null) {
        if (ppRatio > 1.4) {
          bad = `Push/pull ratio ${ppRatio.toFixed(1)}× — ${pushSets} push vs ${pullSets} pull sets. Push is accumulating volume ${Math.round((ppRatio - 1) * 100)}% faster than pull. Risk: anterior shoulder impingement.`;
        } else {
          good = `Push/pull ratio ${ppRatio.toFixed(1)}× (${pushSets} push / ${pullSets} pull) — within the healthy 0.7–1.4× range.`;
        }
      }
      break;
    }

    case 'Lats': {
      if (ppRatio !== null) {
        if (ppRatio <= 1.4) {
          good = `Push/pull ratio ${ppRatio.toFixed(1)}× (${pushSets}/${pullSets} sets) — lat volume is proportional to pressing. Pull-up output is building on a balanced base.`;
        } else {
          bad = `Push/pull ratio ${ppRatio.toFixed(1)}× — pulling muscles are under-trained relative to ${pushSets} push sets. Row and pull frequency needs to increase.`;
        }
      }
      if (sets > 0) {
        capable = `At ${sets} sets (${p}% of volume), lat pulling strength is your primary pull-up driver. Rear delt and rotator cuff stability are the likely limiter for one-arm progressions.`;
      }
      break;
    }

    case 'Upper Back':
    case 'Biceps': {
      if (ppRatio !== null) {
        if (ppRatio <= 1.4) {
          good = `Push/pull ratio ${ppRatio.toFixed(1)}× — pull volume is proportional to push across your training history.`;
        } else {
          bad = `Push/pull ratio ${ppRatio.toFixed(1)}× — pulling muscles are under-trained relative to push volume. ${pushSets} push vs ${pullSets} pull sets.`;
        }
      }
      break;
    }

    case 'Quads': {
      if (hamSets === 0 && quadSets > 0) {
        bad = `${quadSets} quad sets with zero hamstring volume — quad/hamstring ratio is uncapped. Risk: ACL and knee tracking injury.`;
      } else if (qhRatio !== null) {
        if (qhRatio > 2) {
          bad = `Quad/hamstring ratio ${qhRatio.toFixed(1)}× (${quadSets}q / ${hamSets}h sets) — too quad-dominant. Hamstrings carry the ACL load on deceleration. Risk: ACL and knee tracking injury.`;
        } else {
          good = `Quad/hamstring ratio ${qhRatio.toFixed(1)}× (${quadSets}q / ${hamSets}h sets) — within the safe 2× ceiling for knee health.`;
        }
      }
      break;
    }

    case 'Hamstrings': {
      if (qhRatio !== null) {
        if (qhRatio > 2) {
          bad = `Quad/hamstring ratio ${qhRatio.toFixed(1)}× — ${quadSets} quad sets vs ${hamSets} hamstring sets. Sprint deceleration and ACL integrity are primarily hamstring-dependent. Risk: ACL and knee tracking injury.`;
        } else {
          good = `Quad/hamstring ratio ${qhRatio.toFixed(1)}× (${quadSets}q / ${hamSets}h sets) — within the safe 2× ceiling.`;
        }
      } else if (quadSets > 0 && hamSets === 0) {
        bad = `${quadSets} quad sets logged with zero hamstring volume. Risk: ACL and knee tracking injury.`;
      }
      if (sets > 0) {
        capable = `At ${sets} sets (${p}% of volume), posterior-chain output for sprint deceleration and hip hinge is ${qhRatio !== null && qhRatio <= 2 ? 'within healthy range' : 'underdeveloped relative to quad volume'} — the Primal Engine pattern.`;
      }
      break;
    }

    case 'Glutes': {
      const postSets = (['Lower Back', 'Glutes', 'Hamstrings'] as Muscle[])
        .reduce((s, m) => s + (muscleSets.get(m) ?? 0), 0);
      const anteSets = (['Quads', 'Core', 'Chest'] as Muscle[])
        .reduce((s, m) => s + (muscleSets.get(m) ?? 0), 0);
      if (postSets > 0 && anteSets > 0) {
        const paRatio = anteSets / postSets;
        if (paRatio > 2.5) {
          bad = `Anterior chain (${anteSets} sets) is ${paRatio.toFixed(1)}× posterior chain (${postSets} sets). Jump height and sprint power are primarily posterior-chain — this gap shows up athletically before it shows up in the gym.`;
        } else {
          good = `Anterior/posterior ratio ${paRatio.toFixed(1)}× — posterior chain has adequate representation in your training volume.`;
        }
      }
      if (sets > 0) {
        capable = `At ${sets} sets (${p}% of volume), glute training directly loads the primary hip-extension mechanism — the Primal Engine's jumping and sprinting power source.`;
      }
      break;
    }

    case 'Calves': {
      if (sets === 0) {
        bad = `No calf volume across ${total} total sets. Zero Achilles tendon stimulus. The reactive component of jumping, cutting, and landing has no training base.`;
      } else if (p < 3) {
        bad = `${sets} sets (${p}% of volume) — below 3% of total. The Achilles tendon's elastic energy storage drives reactive ground contact; tendons adapt slowly and need consistent direct work.`;
      } else {
        good = `${sets} sets (${p}%) — calf training has consistent representation in your volume.`;
      }
      if (sets > 0) {
        capable = `At ${sets} sets, calf training directly loads the Achilles tendon-spring mechanism — Spider's reactive takeoff and landing are bottlenecked here before lat or quad strength become the limit.`;
      }
      break;
    }

    case 'Core': {
      if (corePct >= 6) {
        good = `Core + Hip Flexors at ${corePct}% of total volume — within the 6–10% range for calisthenics training.`;
        capable = `At ${corePct}% core/hip flexor volume, the structural base for L-sit and hollow body is present. Handstand balance depends on this ratio staying above 6%.`;
      } else if (coreSets > 0) {
        bad = `Core + Hip Flexors at ${corePct}% — below the 6% floor. Spinal stiffness transfers force between limbs; this gap shows up as a power leak in every compound movement, not as a "weak core" feeling.`;
      } else {
        bad = `No core or hip flexor volume logged. Zero spinal stiffness training stimulus.`;
      }
      break;
    }

    case 'Hip Flexors': {
      const hfPct = total > 0 ? Math.round((sets / total) * 100) : 0;
      if (sets === 0) {
        bad = `No hip flexor volume. Anterior pelvic stability under load has no direct training stimulus — the lumbar spine compensates. Risk: lumbar instability.`;
      } else if (hfPct < 2) {
        bad = `Hip flexors at ${hfPct}% of volume — below 2%. Lumbar-hip stability under load is undertrained. Risk: lumbar instability during heavy overhead and carry work.`;
      } else {
        good = `Hip flexors at ${hfPct}% of volume — anterior pelvic stability has direct training stimulus alongside core work.`;
      }
      break;
    }

    case 'Lower Back': {
      if (sets === 0) {
        bad = `No lower back volume across ${total} total sets. Lumbar stabilization under load has no direct training base. Risk: lumbar disc injury.`;
      } else if (p < 3) {
        bad = `${p}% of volume — below the threshold for lumbar integrity under progressive load. Risk: lumbar disc injury under heavy hinges and carries.`;
      } else {
        good = `${sets} sets (${p}%) — lumbar stabilization has active training stimulus relative to total volume.`;
      }
      break;
    }

    case 'Forearms': {
      if (sets === 0) {
        bad = `No forearm volume logged. Grip is a transmission point — force generated by lats and biceps has to pass through the wrist to produce any pulling output. Zero forearm stimulus leaves that transmission untrained. Risk: wrist and elbow tendinopathy.`;
      } else if (p < 2) {
        bad = `${sets} sets (${p}% of volume) — grip is a transmission point for all pulling strength. At this ratio, forearm endurance will cap how much lat and bicep output you can actually use before the grip gives out. Risk: wrist and elbow tendinopathy.`;
      } else {
        good = `${sets} sets (${p}%) — grip and wrist stability have active training stimulus.`;
      }
      if (sets > 0) {
        capable = `At ${sets} sets, forearms are a transmission point — force generated by lats, biceps, and upper back has to pass through the grip to produce pulling output. This ratio determines how much of your pulling strength actually transfers into usable output.`;
      }
      break;
    }

    case 'Traps': {
      if (sets === 0) {
        bad = `No trap volume. Scapular elevation and cervical-thoracic load transfer have no training stimulus — overhead pressing and carrying mechanics suffer.`;
      } else if (p < 2) {
        bad = `${sets} sets (${p}%) — trap volume is below 2%. Scapular winging under overhead load becomes a limiting factor at this ratio.`;
      } else {
        good = `${sets} sets (${p}%) — scapular and cervical stabilization have consistent training volume.`;
      }
      break;
    }
  }

  return { good, bad, capable };
}

function MuscleAnalysis({
  muscle,
  muscleSets,
  total,
}: {
  muscle: Muscle;
  muscleSets: Map<Muscle, number>;
  total: number;
}) {
  const { good, bad, capable } = computeFeedback(muscle, muscleSets, total);
  if (!good && !bad && !capable) return null;

  return (
    <div className="mt-1 space-y-2 pt-3 border-t border-gray-800">
      {good && (
        <div className="flex gap-2 items-start">
          <span className="text-green-500 text-xs font-bold mt-0.5 flex-shrink-0">✓</span>
          <p className="text-xs text-gray-400 leading-relaxed">{good}</p>
        </div>
      )}
      {bad && (
        <div className="flex gap-2 items-start">
          <span className="text-red-500 text-xs font-bold mt-0.5 flex-shrink-0">✗</span>
          <p className="text-xs text-gray-400 leading-relaxed">{bad}</p>
        </div>
      )}
      {capable && (
        <div className="flex gap-2 items-start">
          <span className="text-blue-400 text-xs font-bold mt-0.5 flex-shrink-0">→</span>
          <p className="text-xs text-gray-400 leading-relaxed">{capable}</p>
        </div>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function BodyMap({ strength, mobility, mode, onModeChange }: Props) {
  const [view, setView] = useState<View>('front');
  const [selected, setSelected] = useState<Muscle | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [addingExercise, setAddingExercise] = useState(false);

  // Reset add panel when the selected muscle changes
  useEffect(() => { setAddingExercise(false); }, [selected]);

  const activeData = mode === 'strength' ? strength : mobility;
  const { muscleSets, muscleExercises, unmapped } = activeData;
  const maxSets = Math.max(1, ...Array.from(muscleSets.values()));
  const totalMuscleSets = Math.max(1, Array.from(muscleSets.values()).reduce((a, b) => a + b, 0));

  function pct(muscle: Muscle): number {
    const count = muscleSets.get(muscle) ?? 0;
    return count > 0 ? Math.round((count / totalMuscleSets) * 100) : 0;
  }

  function fill(muscle: Muscle): string {
    const count = muscleSets.get(muscle) ?? 0;
    if (count === 0) return '#1f2937';
    const t = Math.min(1, count / maxSets);
    if (mode === 'strength') {
      const r = Math.round(161 + t * 84);
      const g = Math.round(81  + t * 77);
      const b = Math.round(8   + t * 3);
      return `rgb(${r},${g},${b})`;
    } else {
      // Blue-cyan gradient for mobility
      const r = Math.round(7   + t * (56  - 7));
      const g = Math.round(89  + t * (189 - 89));
      const b = Math.round(133 + t * (248 - 133));
      return `rgb(${r},${g},${b})`;
    }
  }

  function legendColor(t: number): string {
    if (t === 0) return '#1f2937';
    if (mode === 'strength') {
      const r = Math.round(161 + t * 84);
      const g = Math.round(81  + t * 77);
      const b = Math.round(8   + t * 3);
      return `rgb(${r},${g},${b})`;
    } else {
      const r = Math.round(7   + t * (56  - 7));
      const g = Math.round(89  + t * (189 - 89));
      const b = Math.round(133 + t * (248 - 133));
      return `rgb(${r},${g},${b})`;
    }
  }

  function opacity(muscle: Muscle): number {
    const count = muscleSets.get(muscle) ?? 0;
    if (count === 0) return 1;
    return 0.35 + 0.65 * Math.min(1, count / maxSets);
  }

  function regionProps(muscle: Muscle) {
    const isSelected = selected === muscle;
    return {
      style: {
        fill: fill(muscle),
        opacity: opacity(muscle),
        stroke: isSelected ? '#fbbf24' : 'none',
        strokeWidth: isSelected ? 2 : 0,
        cursor: 'pointer',
      },
      role: 'button',
      tabIndex: 0,
      'aria-label': `${muscle}: ${muscleSets.get(muscle) ?? 0} sets`,
      'aria-pressed': isSelected,
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelected(isSelected ? null : muscle); }
      },
      onClick: () => setSelected(selected === muscle ? null : muscle),
    };
  }

  function PctLabel({ muscle, x, y, fs = 5 }: { muscle: Muscle; x: number; y: number; fs?: number }) {
    const p = pct(muscle);
    if (p === 0) return null;
    return (
      <text x={x} y={y} textAnchor="middle" fill="white" fontSize={fs} fontWeight="700" pointerEvents="none" opacity="0.9">
        {p}%
      </text>
    );
  }

  const selectedCount = selected ? (muscleSets.get(selected) ?? 0) : 0;
  const selectedExercises = selected ? (muscleExercises.get(selected) ?? []) : [];

  return (
    <div className="space-y-3">
      {/* Toggle row: Strength/Mobility + Front/Back */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-1 bg-gray-800 rounded-lg p-1">
          {(['strength', 'mobility'] as Mode[]).map((m) => (
            <button
              key={m}
              onClick={() => { onModeChange(m); setSelected(null); }}
              className={`px-3 h-11 rounded-md text-sm font-medium capitalize transition-colors ${
                mode === m ? 'bg-gray-700 text-white' : 'text-gray-400 hover:text-gray-300'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
        <div className="flex gap-1 bg-gray-800 rounded-lg p-1">
          {(['front', 'back'] as View[]).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`px-3 h-11 rounded-md text-sm font-medium capitalize transition-colors ${
                view === v ? 'bg-gray-700 text-white' : 'text-gray-400 hover:text-gray-300'
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {/* Mode label */}
      <p className="text-xs text-gray-400">
        {mode === 'strength'
          ? 'Reps and loaded sets — each cell shows strength volume.'
          : 'Timed, unloaded holds and stretches — each cell shows mobility sessions.'}
      </p>

      {/* SVG Body */}
      <svg viewBox="0 0 260 258" className="w-full" style={{ display: 'block' }}>
        {/* Head */}
        <circle cx="130" cy="16" r="13" fill="#374151" />
        {/* Neck */}
        <rect x="123" y="28" width="14" height="7" fill="#374151" />

        {view === 'front' && <>
          <rect x="58" y="35" width="32" height="22" rx="6" {...regionProps('Shoulders')} />
          <rect x="170" y="35" width="32" height="22" rx="6" {...regionProps('Shoulders')} />
          <rect x="90" y="35" width="80" height="38" rx="7" {...regionProps('Chest')} />
          <rect x="32" y="55" width="26" height="38" rx="6" {...regionProps('Biceps')} />
          <rect x="202" y="55" width="26" height="38" rx="6" {...regionProps('Biceps')} />
          <rect x="24" y="95" width="22" height="32" rx="5" {...regionProps('Forearms')} />
          <rect x="214" y="95" width="22" height="32" rx="5" {...regionProps('Forearms')} />
          <rect x="90" y="75" width="80" height="44" rx="6" {...regionProps('Core')} />
          <rect x="90" y="121" width="80" height="16" rx="4" {...regionProps('Hip Flexors')} />
          <rect x="82" y="139" width="36" height="54" rx="7" {...regionProps('Quads')} />
          <rect x="142" y="139" width="36" height="54" rx="7" {...regionProps('Quads')} />
          <rect x="82" y="195" width="34" height="42" rx="6" {...regionProps('Calves')} />
          <rect x="144" y="195" width="34" height="42" rx="6" {...regionProps('Calves')} />

          <PctLabel muscle="Shoulders" x={74} y={49} fs={6} />
          <PctLabel muscle="Shoulders" x={186} y={49} fs={6} />
          <text x="130" y="52" textAnchor="middle" fill="white" fontSize="7.5" fontWeight="600" pointerEvents="none">Chest</text>
          <PctLabel muscle="Chest" x={130} y={62} fs={6.5} />
          <text x="45" y="72" textAnchor="middle" fill="white" fontSize="6" pointerEvents="none">Biceps</text>
          <PctLabel muscle="Biceps" x={45} y={80} fs={6} />
          <text x="215" y="72" textAnchor="middle" fill="white" fontSize="6" pointerEvents="none">Biceps</text>
          <PctLabel muscle="Biceps" x={215} y={80} fs={6} />
          <text x="35" y="109" textAnchor="middle" fill="white" fontSize="5.5" pointerEvents="none">Arms</text>
          <PctLabel muscle="Forearms" x={35} y={118} fs={5.5} />
          <text x="225" y="109" textAnchor="middle" fill="white" fontSize="5.5" pointerEvents="none">Arms</text>
          <PctLabel muscle="Forearms" x={225} y={118} fs={5.5} />
          <text x="130" y="93" textAnchor="middle" fill="white" fontSize="7.5" fontWeight="600" pointerEvents="none">Core</text>
          <PctLabel muscle="Core" x={130} y={103} fs={6.5} />
          <PctLabel muscle="Hip Flexors" x={130} y={132} fs={5.5} />
          <text x="100" y="163" textAnchor="middle" fill="white" fontSize="6.5" pointerEvents="none">Quad</text>
          <PctLabel muscle="Quads" x={100} y={172} fs={6.5} />
          <text x="160" y="163" textAnchor="middle" fill="white" fontSize="6.5" pointerEvents="none">Quad</text>
          <PctLabel muscle="Quads" x={160} y={172} fs={6.5} />
          <PctLabel muscle="Calves" x={99} y={219} fs={6} />
          <PctLabel muscle="Calves" x={161} y={219} fs={6} />
        </>}

        {view === 'back' && <>
          <rect x="58" y="35" width="32" height="22" rx="6" {...regionProps('Rear Delts')} />
          <rect x="170" y="35" width="32" height="22" rx="6" {...regionProps('Rear Delts')} />
          <rect x="90" y="35" width="80" height="26" rx="6" {...regionProps('Traps')} />
          <rect x="92" y="63" width="76" height="36" rx="6" {...regionProps('Upper Back')} />
          <rect x="62" y="61" width="30" height="48" rx="6" {...regionProps('Lats')} />
          <rect x="168" y="61" width="30" height="48" rx="6" {...regionProps('Lats')} />
          <rect x="32" y="55" width="26" height="38" rx="6" {...regionProps('Triceps')} />
          <rect x="202" y="55" width="26" height="38" rx="6" {...regionProps('Triceps')} />
          <rect x="24" y="95" width="22" height="32" rx="5" {...regionProps('Forearms')} />
          <rect x="214" y="95" width="22" height="32" rx="5" {...regionProps('Forearms')} />
          <rect x="92" y="101" width="76" height="26" rx="5" {...regionProps('Lower Back')} />
          <rect x="84" y="129" width="38" height="34" rx="7" {...regionProps('Glutes')} />
          <rect x="138" y="129" width="38" height="34" rx="7" {...regionProps('Glutes')} />
          <rect x="84" y="165" width="36" height="54" rx="7" {...regionProps('Hamstrings')} />
          <rect x="140" y="165" width="36" height="54" rx="7" {...regionProps('Hamstrings')} />
          <rect x="84" y="221" width="34" height="36" rx="6" {...regionProps('Calves')} />
          <rect x="142" y="221" width="34" height="36" rx="6" {...regionProps('Calves')} />

          <PctLabel muscle="Rear Delts" x={74} y={49} fs={6} />
          <PctLabel muscle="Rear Delts" x={186} y={49} fs={6} />
          <text x="130" y="50" textAnchor="middle" fill="white" fontSize="7.5" fontWeight="600" pointerEvents="none">Traps</text>
          <PctLabel muscle="Traps" x={130} y={59} fs={6.5} />
          <text x="130" y="80" textAnchor="middle" fill="white" fontSize="7" fontWeight="600" pointerEvents="none">U.Back</text>
          <PctLabel muscle="Upper Back" x={130} y={89} fs={6.5} />
          <PctLabel muscle="Lats" x={77} y={88} fs={6} />
          <PctLabel muscle="Lats" x={183} y={88} fs={6} />
          <text x="45" y="72" textAnchor="middle" fill="white" fontSize="6" pointerEvents="none">Triceps</text>
          <PctLabel muscle="Triceps" x={45} y={80} fs={6} />
          <text x="215" y="72" textAnchor="middle" fill="white" fontSize="6" pointerEvents="none">Triceps</text>
          <PctLabel muscle="Triceps" x={215} y={80} fs={6} />
          <text x="35" y="109" textAnchor="middle" fill="white" fontSize="5.5" pointerEvents="none">Arms</text>
          <PctLabel muscle="Forearms" x={35} y={118} fs={5.5} />
          <text x="225" y="109" textAnchor="middle" fill="white" fontSize="5.5" pointerEvents="none">Arms</text>
          <PctLabel muscle="Forearms" x={225} y={118} fs={5.5} />
          <text x="130" y="113" textAnchor="middle" fill="white" fontSize="6" pointerEvents="none">L.Back</text>
          <PctLabel muscle="Lower Back" x={130} y={121} fs={6} />
          <text x="103" y="147" textAnchor="middle" fill="white" fontSize="6.5" pointerEvents="none">Glute</text>
          <PctLabel muscle="Glutes" x={103} y={156} fs={6.5} />
          <text x="157" y="147" textAnchor="middle" fill="white" fontSize="6.5" pointerEvents="none">Glute</text>
          <PctLabel muscle="Glutes" x={157} y={156} fs={6.5} />
          <PctLabel muscle="Hamstrings" x={102} y={194} fs={6} />
          <PctLabel muscle="Hamstrings" x={158} y={194} fs={6} />
          <PctLabel muscle="Calves" x={101} y={242} fs={6} />
          <PctLabel muscle="Calves" x={159} y={242} fs={6} />
        </>}
      </svg>

      {/* Muscle detail panel */}
      {selected ? (
        <div className="border border-gray-800 rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-amber-400">{selected}</span>
            <div>
              <span className="text-xs text-gray-400">{selectedCount} {mode === 'mobility' ? 'sessions' : 'sets'}</span>
              {pct(selected) > 0 && (
                <span className="text-xs text-amber-500 ml-2 font-semibold">{pct(selected)}%</span>
              )}
            </div>
          </div>
          {selectedExercises.length === 0 ? (
            <p className="text-xs text-gray-400">No exercises mapped yet.</p>
          ) : (
            <details className="group">
              <summary className="text-xs text-gray-400 cursor-pointer select-none list-none flex items-center gap-1 hover:text-gray-300">
                <span className="group-open:rotate-90 transition-transform inline-block text-gray-400">▶</span>
                {selectedExercises.length} exercise{selectedExercises.length !== 1 ? 's' : ''}
              </summary>
              <ul className="mt-1.5 max-h-48 overflow-y-auto space-y-1 pr-1">
                {selectedExercises.map((ex) => (
                  <li key={ex}>
                    <button type="button" onClick={() => setEditing(ex)} className="w-full min-h-11 flex justify-between items-center gap-3 text-left text-sm text-gray-200">
                      {ex} <span className="text-blue-300 flex-shrink-0">Change</span>
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}
          <button
            type="button"
            onClick={() => setAddingExercise(true)}
            className="text-xs text-blue-400 hover:text-blue-300 py-1"
          >
            + Add an exercise
          </button>
          {/* Strength analysis only — mobility map doesn't have push/pull context */}
          {mode === 'strength' && (
            <MuscleAnalysis
              muscle={selected}
              muscleSets={muscleSets}
              total={totalMuscleSets}
            />
          )}
        </div>
      ) : (
        <p className="text-xs text-gray-400 text-center">Tap a region to see exercises</p>
      )}

      {/* Colour scale legend */}
      <div className="flex items-center gap-2">
        <span className="text-xs text-gray-400">Less</span>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <span
            key={t}
            className="w-5 h-3 rounded-sm"
            style={{
              backgroundColor: legendColor(t),
              opacity: t === 0 ? 1 : 0.35 + 0.65 * t,
            }}
          />
        ))}
        <span className="text-xs text-gray-400">More</span>
      </div>

      {/* Unmapped exercises */}
      {unmapped.length > 0 && (
        <details className="group">
          <summary className="text-xs text-gray-400 cursor-pointer hover:text-gray-400 flex items-center gap-1 list-none">
            <span className="group-open:rotate-90 transition-transform inline-block">▶</span>
            {unmapped.length} unmapped exercise{unmapped.length !== 1 ? 's' : ''}
          </summary>
          <div className="mt-2 text-xs text-gray-400 space-y-0.5 pl-4">
            {unmapped.map((u) => (
              <button key={u.name} type="button" onClick={() => setEditing(u.name)} className="block w-full min-h-11 text-left text-sm text-gray-200">
                {u.name} ›
              </button>
            ))}
          </div>
        </details>
      )}

      {editing && <MuscleOverrideEditor exerciseName={editing} onClose={() => setEditing(null)} />}
      {addingExercise && selected && (
        <AddExerciseToMuscle
          muscle={selected}
          mode={mode}
          onClose={() => setAddingExercise(false)}
        />
      )}
    </div>
  );
}
