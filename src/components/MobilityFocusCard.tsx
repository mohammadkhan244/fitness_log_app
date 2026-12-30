import type { BodyMapData, Muscle } from '../hooks/useBodyMap';
import { useCapabilities } from '../hooks/useCapabilities';
import type { CapabilityResult } from '../hooks/useCapabilities';

interface Props {
  mobility: BodyMapData;
}

// Priority order — muscles most likely to become silent limiters first
const FOCUS_ORDER: Muscle[] = [
  'Hip Flexors', 'Hamstrings', 'Lower Back', 'Shoulders',
  'Upper Back', 'Calves', 'Forearms', 'Glutes', 'Quads',
];

// Which capability IDs prove a given muscle's mobility is already demonstrated.
// A muscle is excluded from Today's Mobility Focus when any of its listed
// capabilities has status 'demonstrated' or 'confirmed-transfer'.
const CAPABILITY_COVERS: Partial<Record<Muscle, string[]>> = {
  'Forearms': ['wrist-extension'],
  'Calves':   ['ankle-dorsiflexion'],
};

function buildCoveredMuscles(capabilities: CapabilityResult[]): Set<Muscle> {
  const proven = new Set(
    capabilities
      .filter((r) => r.status === 'demonstrated' || r.status === 'confirmed-transfer')
      .map((r) => r.capability.id),
  );
  const covered = new Set<Muscle>();
  for (const [muscle, capIds] of Object.entries(CAPABILITY_COVERS) as [Muscle, string[]][]) {
    if (capIds.some((id) => proven.has(id))) covered.add(muscle);
  }
  return covered;
}

interface MuscleMeta {
  displayName?: string;
  why: string;
  exercises: string[];
}

const MUSCLE_META: Record<string, MuscleMeta> = {
  'Hip Flexors': {
    why: "Tight hip flexors limit how low you can squat, how straight your handstand looks, and how long your running stride is. When they're tight, your lower back does extra work to compensate.",
    exercises: ['90/90 hip stretch', 'Couch stretch', 'Kneeling lunge stretch'],
  },
  'Hamstrings': {
    why: 'Short hamstrings put extra load on your lower back every time you hinge forward. Strong hamstrings without flexibility means stored tension — not actual usable range.',
    exercises: ['Pancake stretch', 'Standing forward fold', 'Single-leg hamstring stretch'],
  },
  'Lower Back': {
    why: "A stiff lower back transfers force through your joints instead of your muscles. Keeping it mobile means your muscles do the work — not your discs and joints.",
    exercises: ["Child's pose", 'Cat-cow', 'Jefferson curl (unloaded)'],
  },
  'Shoulders': {
    why: 'Shoulder mobility limits how good your handstand looks and how well you can press overhead. Your strength gets you to the range you have. Mobility decides what that range is.',
    exercises: ['Thread the needle', 'Doorway chest stretch', 'Cross-body shoulder stretch'],
  },
  'Upper Back': {
    why: "A stiff upper back (the mid-spine between neck and lower back) forces your lower back to compensate on overhead work. Freeing it up is key to a clean handstand.",
    exercises: ['Thread the needle', 'Thoracic rotation', 'Book openings'],
  },
  'Calves': {
    why: 'Limited ankle flexibility (how far your shin can tilt forward) causes your heels to rise in squats and puts extra stress on your Achilles when landing. Good ankle range makes jumps and sprints safer and more powerful.',
    exercises: ['Standing calf stretch', 'Ankle mobility circles', 'Downward dog'],
  },
  'Forearms': {
    displayName: 'Wrist extension',
    why: 'Wrist extension range (how far back your wrist bends) limits your handstand, push-up depth, and pressing overhead. It\'s often the hidden limit on pressing skills.',
    exercises: ['Wrist extension stretch', 'Prayer stretch', 'Wrist circles'],
  },
  'Glutes': {
    why: 'Tight glutes and hip rotators limit how wide your squat stance can be and how stable you are on one leg. Glute mobility lets your glute strength actually work through a full range.',
    exercises: ['Pigeon pose', '90/90 hip rotation', 'Figure-four stretch'],
  },
  'Quads': {
    why: 'Quad flexibility determines how deep you can squat. Tight quads from lots of training without stretching build up tension in the knee over time.',
    exercises: ['Couch stretch', 'Standing quad stretch', 'Kneeling quad stretch'],
  },
};

function findFocus(
  muscleSets: Map<Muscle, number>,
  covered: Set<Muscle>,
): { muscle: Muscle; sessions: number } | null {
  const candidates = FOCUS_ORDER.filter((m) => !covered.has(m));
  if (candidates.length === 0) return null;
  // First: any zero-session muscle in priority order
  const zeroMuscle = candidates.find((m) => (muscleSets.get(m) ?? 0) === 0);
  if (zeroMuscle) return { muscle: zeroMuscle, sessions: 0 };
  // Fallback: lowest session count
  return candidates
    .map((m) => ({ muscle: m, sessions: muscleSets.get(m) ?? 0 }))
    .reduce((min, curr) => (curr.sessions < min.sessions ? curr : min));
}

export default function MobilityFocusCard({ mobility }: Props) {
  const capabilities = useCapabilities();
  const covered = buildCoveredMuscles(capabilities);

  const candidates = FOCUS_ORDER.filter((m) => !covered.has(m));
  const allCovered =
    candidates.length === 0 || candidates.every((m) => (mobility.muscleSets.get(m) ?? 0) >= 3);

  const focus = allCovered ? null : findFocus(mobility.muscleSets, covered);
  const meta = focus ? MUSCLE_META[focus.muscle] : null;

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 space-y-3">
      <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">
        Today's Mobility Focus
      </p>

      {!focus ? (
        <div className="space-y-1">
          <p className="text-sm font-semibold text-cyan-400">All key areas covered</p>
          <p className="text-xs text-gray-400 leading-relaxed">
            All priority stretching areas have enough sessions logged. Keep rotating through them — flexibility fades faster than it builds if you stop.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-cyan-400">
              {meta?.displayName ?? focus.muscle}
            </span>
            <span className="text-xs text-gray-400">
              {focus.sessions === 0
                ? 'no sessions yet'
                : `${focus.sessions} session${focus.sessions !== 1 ? 's' : ''}`}
            </span>
          </div>

          {meta && (
            <>
              <p className="text-xs text-gray-400 leading-relaxed">{meta.why}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {meta.exercises.map((ex) => (
                  <span key={ex} className="text-xs bg-gray-800 text-gray-300 px-2 py-1 rounded-lg">
                    {ex}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
