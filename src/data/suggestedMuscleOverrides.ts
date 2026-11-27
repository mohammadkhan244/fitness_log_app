import type { MovementPattern } from '../types';
import type { Muscle } from '../hooks/useBodyMap';
import { normalizeExerciseName } from '../utils/normalizeExerciseName';

export interface SuggestedOverride {
  primaryMuscles: Muscle[];
  secondaryMuscles: Muscle[];
  movementPattern: MovementPattern;
  confidence?: 'H' | 'M' | 'L';
}

// ─── Raw seed ─────────────────────────────────────────────────────────────────
// Each entry covers one or more exercise name variants.  At module load time
// every name is normalized and registered in SUGGESTED_OVERRIDES.
// ignore:true marks non-exercise import rows (date headers, totals, etc.);
// those names go into IGNORED_EXERCISES instead.

type SeedEntry =
  | {
      names: string[];
      primary: string[];
      secondary: string[];
      pattern: MovementPattern;
      confidence: 'H' | 'M' | 'L';
      ignore?: false;
    }
  | {
      names: string[];
      ignore: true;
    };

const SEED: SeedEntry[] = [
  // ── Core ────────────────────────────────────────────────────────────────────
  {
    names: ['Ab wheel', 'Ab Wheel Roll-out'],
    primary: ['Core'],
    secondary: ['Lats', 'Shoulders', 'Hip Flexors'],
    pattern: 'other',
    confidence: 'H',
  },
  {
    names: ['Deadhang L-Sit', 'L-sit', 'L-sits', 'Pike levers'],
    primary: ['Core', 'Hip Flexors'],
    secondary: ['Triceps', 'Shoulders', 'Forearms'],
    pattern: 'other',
    confidence: 'M',
  },
  {
    names: [
      'Deadhang psoas leg raises', 'Hanging leg raise', 'Hanging leg raises',
      'Leg raises', 'Psoas leg raises', 'Weighted leg raise', 'Weighted leg raises',
      'Lying leg raise',
    ],
    primary: ['Core', 'Hip Flexors'],
    secondary: ['Forearms'],
    pattern: 'other',
    confidence: 'H',
  },
  {
    names: [
      'Hollow body', 'Hollow Body Hold', 'Hollow body holds', 'Hollow body rocking',
      'Hollow body rocks', 'Hollow-body rocks', 'Rocking hollow body holds', 'V-ups', 'Dead Bug',
    ],
    primary: ['Core'],
    secondary: ['Hip Flexors'],
    pattern: 'other',
    confidence: 'H',
  },
  {
    names: [
      'Front Plank (weighted)', 'Plank', 'Plank (mixed front/side)', 'Plank hold',
      'Plank Hold (benchmark)', 'Planks (front + 2 sides)', 'Single-leg/Single-arm Plank',
      'Side Plank', 'Moving plank (bookbag)', 'Moving Plank KB (L-R)', 'Core',
    ],
    primary: ['Core'],
    secondary: ['Shoulders', 'Glutes'],
    pattern: 'other',
    confidence: 'H',
  },
  {
    names: ['Superman holds', 'Superman rocks', 'Lower Back'],
    primary: ['Lower Back', 'Glutes'],
    secondary: ['Rear Delts', 'Upper Back'],
    pattern: 'other',
    confidence: 'M',
  },
  {
    names: ['Russian twist', 'Russian twists', 'Sandbag Russian twists', 'Sandbag rotations', 'Wood cable chop'],
    primary: ['Core'],
    secondary: ['Shoulders', 'Hip Flexors'],
    pattern: 'rotate',
    confidence: 'H',
  },

  // ── Pull / Back ──────────────────────────────────────────────────────────────
  {
    names: ['Archer Cable Pull'],
    primary: ['Lats'],
    secondary: ['Upper Back', 'Biceps', 'Rear Delts', 'Forearms', 'Core'],
    pattern: 'pull',
    confidence: 'H',
  },
  {
    names: [
      'Pull-ups', 'Pullups', 'Pull-ups (benchmark)', 'Pull-ups (collarbone to bar)',
      'Ring pullups', 'Weighted pull-up', 'Weighted pull-ups', 'Weighted pullups',
      'Bookbag Pull-ups',
    ],
    primary: ['Lats'],
    secondary: ['Biceps', 'Upper Back', 'Forearms', 'Rear Delts', 'Core'],
    pattern: 'pull',
    confidence: 'H',
  },
  {
    names: ['Chin-ups', 'Chinups'],
    primary: ['Lats', 'Biceps'],
    secondary: ['Upper Back', 'Forearms', 'Core'],
    pattern: 'pull',
    confidence: 'H',
  },
  {
    names: [
      'Lat pulldown', 'Lat pulldown (chest to bar)', 'Lat pulldowns', 'One-arm lat pulldown',
      'One-arm lat pulls', 'Cable pull', 'Cable pull explosive', 'Super wide grip pull test', 'Lats',
    ],
    primary: ['Lats'],
    secondary: ['Biceps', 'Upper Back', 'Rear Delts', 'Forearms'],
    pattern: 'pull',
    confidence: 'M',
  },
  {
    names: [
      'Cable row', 'Cable rows', 'Seated cable rows', 'DB rows', 'Bookbag rows',
      'Full body rows', 'Rows AMRAP', 'Mid-back',
    ],
    primary: ['Upper Back', 'Lats'],
    secondary: ['Biceps', 'Rear Delts', 'Forearms', 'Lower Back'],
    pattern: 'pull',
    confidence: 'H',
  },
  {
    names: [
      'Inverted rows', 'Inverted rows (dip bars)', 'Inverted rows (Ramadan)', 'Tuck inverted rows',
    ],
    primary: ['Upper Back', 'Lats'],
    secondary: ['Biceps', 'Rear Delts', 'Forearms', 'Core'],
    pattern: 'pull',
    confidence: 'H',
  },
  {
    names: ['Face pulls', 'Face Pulls (resistance band)', 'Reverse flys', 'Rear Delts'],
    primary: ['Rear Delts', 'Upper Back'],
    secondary: ['Traps', 'Shoulders'],
    pattern: 'pull',
    confidence: 'H',
  },
  {
    names: ['Sandbag curls', 'Biceps'],
    primary: ['Biceps'],
    secondary: ['Forearms'],
    pattern: 'pull',
    confidence: 'H',
  },
  {
    names: ['Zottman hammer curls'],
    primary: ['Biceps', 'Forearms'],
    secondary: [],
    pattern: 'pull',
    confidence: 'H',
  },
  {
    names: ['DB pullovers'],
    primary: ['Lats', 'Chest'],
    secondary: ['Triceps', 'Core'],
    pattern: 'pull',
    confidence: 'M',
  },
  {
    names: ['Deadhang'],
    primary: ['Forearms', 'Lats'],
    secondary: ['Shoulders', 'Core'],
    pattern: 'pull',
    confidence: 'M',
  },
  {
    names: ['Prone Y-raise', 'Wall Kelso shrugs'],
    primary: ['Upper Back', 'Traps'],
    secondary: ['Rear Delts', 'Lower Back'],
    pattern: 'pull',
    confidence: 'M',
  },
  {
    names: ['Sandbag bear crawl pull'],
    primary: ['Shoulders', 'Core'],
    secondary: ['Lats', 'Quads', 'Triceps'],
    pattern: 'pull',
    confidence: 'L',
  },

  // ── Push / Chest ─────────────────────────────────────────────────────────────
  {
    names: [
      'Pushups', 'Push-ups', 'Bookbag push-ups', 'Weighted push-up', 'Pushup flow',
      'Incline pushup flow', 'Clapping pushups', 'Upper body explosive pushups',
      'Deficit pushups', 'Superman pushups', 'Hollow-body pushups', 'Rotational pushup',
      'Clapping-diamond-regular pushup combo',
    ],
    primary: ['Chest'],
    secondary: ['Triceps', 'Shoulders', 'Core'],
    pattern: 'push',
    confidence: 'H',
  },
  {
    names: ['Diamond pushups'],
    primary: ['Triceps', 'Chest'],
    secondary: ['Shoulders', 'Core'],
    pattern: 'push',
    confidence: 'H',
  },
  {
    names: ['Pseudo planche pushups', 'Planche lean (GTG)', 'Planche leans'],
    primary: ['Shoulders', 'Chest'],
    secondary: ['Core', 'Triceps', 'Forearms'],
    pattern: 'push',
    confidence: 'H',
  },
  {
    names: ['Bookbag Dips', 'Dip bar dips', 'Dips', 'Dips AMRAP', 'Dip AMRAP PR'],
    primary: ['Chest', 'Triceps'],
    secondary: ['Shoulders', 'Core'],
    pattern: 'push',
    confidence: 'H',
  },
  {
    names: ['Bench dips', 'Tricep bench dips', 'Tricep dips', 'Weighted tricep dips'],
    primary: ['Triceps'],
    secondary: ['Chest', 'Shoulders'],
    pattern: 'push',
    confidence: 'M',
  },
  {
    names: [
      'Dip bar tricep extensions', 'Tricep extensions', 'Tricep overhead extensions',
      'Tricep pushdowns', 'Tricep Pulldowns', 'Triceps',
    ],
    primary: ['Triceps'],
    secondary: ['Shoulders'],
    pattern: 'push',
    confidence: 'H',
  },
  {
    names: ['Chest press', 'Chest'],
    primary: ['Chest'],
    secondary: ['Triceps', 'Shoulders'],
    pattern: 'push',
    confidence: 'H',
  },
  {
    names: ['Wall push', 'Iso-hold: punch'],
    primary: ['Chest', 'Shoulders'],
    secondary: ['Triceps', 'Core'],
    pattern: 'push',
    confidence: 'M',
  },
  {
    names: ['Box push (functional)'],
    primary: ['Quads', 'Glutes'],
    secondary: ['Chest', 'Shoulders', 'Triceps', 'Core'],
    pattern: 'push',
    confidence: 'L',
  },

  // ── Shoulder press / overhead ────────────────────────────────────────────────
  {
    names: [
      'Barbell shoulder press', 'OHP', 'DB OHP', 'Military press', 'Shoulder press',
      'Vertical KB press', 'Sandbag military press',
    ],
    primary: ['Shoulders'],
    secondary: ['Triceps', 'Traps', 'Core'],
    pattern: 'push',
    confidence: 'H',
  },
  {
    names: [
      'KB lateral raises', 'Lateral raises', 'Lateral raises slow tempo',
      'Lateral raises too easy', 'Side delt raise', 'Side Delts', 'Front Delts',
    ],
    primary: ['Shoulders'],
    secondary: ['Traps'],
    pattern: 'push',
    confidence: 'H',
  },
  {
    names: [
      'Pike push-ups', 'Pike Push-ups (stair edge)', 'Pike pushup progressions', 'Pike pushups',
      'Single-leg pike pushups', 'HSPU', 'Wall HSPU', 'Handstand pushup negatives',
    ],
    primary: ['Shoulders'],
    secondary: ['Triceps', 'Traps', 'Chest', 'Core'],
    pattern: 'push',
    confidence: 'H',
  },
  {
    names: [
      'Freestanding PR', 'Handstand', 'Handstand Attempts', 'Handstand continuous hold',
      'Handstand freestanding', 'Handstand hold', 'Handstand Hold (benchmark)',
      'Handstand holds', 'Handstand PR', 'Handstand practice', 'Handstand tucks',
      'Handstand wall hold', 'Handstand wall holds', 'Wall handstand hold', 'Wall handstands',
    ],
    primary: ['Shoulders', 'Forearms', 'Core'],
    secondary: ['Triceps', 'Traps', 'Upper Back'],
    pattern: 'other',
    confidence: 'H',
  },
  {
    names: ['T-pose holds'],
    primary: ['Shoulders'],
    secondary: ['Upper Back', 'Rear Delts'],
    pattern: 'other',
    confidence: 'L',
  },

  // ── Hinge / Posterior chain ──────────────────────────────────────────────────
  {
    names: ['Deadlift', 'Deadlifts'],
    primary: ['Hamstrings', 'Glutes', 'Lower Back'],
    secondary: ['Traps', 'Forearms', 'Quads', 'Core', 'Upper Back', 'Lats'],
    pattern: 'hinge',
    confidence: 'H',
  },
  {
    names: ['Good mornings'],
    primary: ['Hamstrings', 'Glutes', 'Lower Back'],
    secondary: ['Core', 'Upper Back'],
    pattern: 'hinge',
    confidence: 'H',
  },
  {
    names: ['Jefferson curl', 'Jefferson curl (bookbag)'],
    primary: ['Hamstrings', 'Lower Back'],
    secondary: ['Glutes', 'Upper Back', 'Core'],
    pattern: 'hinge',
    confidence: 'H',
  },
  {
    names: ['KB swings'],
    primary: ['Glutes', 'Hamstrings'],
    secondary: ['Lower Back', 'Core', 'Shoulders', 'Forearms'],
    pattern: 'hinge',
    confidence: 'H',
  },
  {
    names: ['Glute bridges', 'Single-leg glute bridges', 'Glutes'],
    primary: ['Glutes'],
    secondary: ['Hamstrings', 'Core', 'Lower Back'],
    pattern: 'hinge',
    confidence: 'H',
  },
  {
    names: [
      'Band leg curls', 'Single leg band curls', 'Nordic curls', 'Nordic leg curls',
      'Hamstring', 'Hamstrings',
    ],
    primary: ['Hamstrings'],
    secondary: ['Calves', 'Glutes'],
    pattern: 'hinge',
    confidence: 'M',
  },

  // ── Squat / Quad dominant ────────────────────────────────────────────────────
  {
    names: [
      'Back squat', 'Front squat', 'Front rack squat', 'Zercher squat', 'Goblet squat',
      'DB goblet squat', 'DB squats', 'Sandbag goblet squats', 'Sandbag bear hug squats',
      'Bookbag squats',
    ],
    primary: ['Quads', 'Glutes'],
    secondary: ['Hamstrings', 'Core', 'Lower Back'],
    pattern: 'squat',
    confidence: 'H',
  },
  {
    names: ['Single leg squats', 'Single-leg squats', 'Pistol squat'],
    primary: ['Quads', 'Glutes'],
    secondary: ['Hamstrings', 'Calves', 'Core'],
    pattern: 'squat',
    confidence: 'H',
  },
  {
    names: ['BSS', 'Bulgarian split squat', 'Bulgarian split squats'],
    primary: ['Quads', 'Glutes'],
    secondary: ['Hamstrings', 'Core', 'Hip Flexors'],
    pattern: 'squat',
    confidence: 'H',
  },
  {
    names: ['Wall sits', 'Single leg wall sit', 'Single-leg wall sits', 'Quads'],
    primary: ['Quads'],
    secondary: ['Glutes', 'Calves'],
    pattern: 'squat',
    confidence: 'H',
  },
  {
    names: [
      'Horse stance', 'Horse stance (straight-arm variant)', 'Horse Stance (benchmark)',
      'Horse Stance (weighted)', 'Horse stance + 10lb KB (outstretched)',
    ],
    primary: ['Quads', 'Glutes'],
    secondary: ['Core', 'Shoulders', 'Calves'],
    pattern: 'squat',
    confidence: 'M',
  },
  {
    names: ['Cossack squat', 'Cossack squats', 'Over-shoulder Cossack squats', 'Rice bag Cossacks'],
    primary: ['Quads', 'Glutes'],
    secondary: ['Hamstrings', 'Core'],
    pattern: 'squat',
    confidence: 'M',
  },
  {
    names: ['Sandbag over-shoulder step-ups (2 stairs)', 'Suitcase + OH lunge'],
    primary: ['Quads', 'Glutes'],
    secondary: ['Hamstrings', 'Core', 'Shoulders'],
    pattern: 'squat',
    confidence: 'M',
  },
  {
    names: ['Duck walking'],
    primary: ['Quads', 'Glutes'],
    secondary: ['Calves', 'Hip Flexors', 'Core'],
    pattern: 'squat',
    confidence: 'L',
  },

  // ── Calves ───────────────────────────────────────────────────────────────────
  {
    names: [
      'Bodyweight calf raises', 'Calf raises', 'Heavy calf raises', 'Sandbag Calf Raises',
      'Stair Calf Raises', 'Weighted calf pulses', 'Weighted stair calf raises', 'Calves',
    ],
    primary: ['Calves'],
    secondary: [],
    pattern: 'other',
    confidence: 'H',
  },

  // ── Carry ────────────────────────────────────────────────────────────────────
  {
    names: ['Carrying 50lb feed sacks daily', 'Salt bag carry (functional)', 'Spool carry'],
    primary: ['Forearms', 'Core', 'Traps'],
    secondary: ['Glutes', 'Quads', 'Upper Back', 'Shoulders'],
    pattern: 'carry',
    confidence: 'M',
  },

  // ── Rotate / Sport ───────────────────────────────────────────────────────────
  {
    names: ['Shadow boxing', 'Boxing Class (mitt+bag)'],
    primary: ['Shoulders', 'Core'],
    secondary: ['Lower Back', 'Calves', 'Triceps', 'Chest', 'Quads'],
    pattern: 'rotate',
    confidence: 'M',
  },

  // ── Full-body / flows ────────────────────────────────────────────────────────
  {
    names: [
      'Clean & press', 'KB clean & press', 'Sandbag C&P', 'Rice bag clean+squat+press',
      'Sandbag Flow', 'Sandbag flow (step-squat-press)',
    ],
    primary: ['Shoulders', 'Glutes', 'Quads'],
    secondary: ['Hamstrings', 'Traps', 'Triceps', 'Core', 'Lower Back'],
    pattern: 'other',
    confidence: 'M',
  },

  // ── Skills / gymnastics ──────────────────────────────────────────────────────
  {
    names: ['Crow', 'Crow holds', 'Crow stance', 'Crow stance holds'],
    primary: ['Forearms', 'Core'],
    secondary: ['Shoulders', 'Triceps', 'Hip Flexors'],
    pattern: 'other',
    confidence: 'M',
  },

  // ── Accessory ────────────────────────────────────────────────────────────────
  {
    names: ['Neck exercises'],
    primary: ['Traps'],
    secondary: [],
    pattern: 'other',
    confidence: 'L',
  },
  {
    names: ['External Rotation'],
    primary: ['Rear Delts'],
    secondary: ['Upper Back'],
    pattern: 'other',
    confidence: 'M',
  },
  {
    names: ['Single leg stand'],
    primary: ['Calves', 'Glutes'],
    secondary: ['Core'],
    pattern: 'other',
    confidence: 'L',
  },
  {
    names: ['Single leg stair Jumps', 'Single stair jump', 'Single-leg stair jumps'],
    primary: ['Quads', 'Calves', 'Glutes'],
    secondary: ['Hamstrings', 'Core'],
    pattern: 'other',
    confidence: 'M',
  },

  // ── Cardio / sport ───────────────────────────────────────────────────────────
  {
    names: ['Run', 'Football', 'Pickleball', 'Walking', 'Park Walk'],
    primary: ['Quads', 'Calves'],
    secondary: ['Glutes', 'Hamstrings'],
    pattern: 'other',
    confidence: 'M',
  },
  {
    names: ['Spider-Verse sprint workout'],
    primary: ['Quads', 'Hamstrings', 'Glutes'],
    secondary: ['Calves', 'Core', 'Shoulders'],
    pattern: 'other',
    confidence: 'L',
  },
  {
    names: ['Reverse stair crawl'],
    primary: ['Quads', 'Shoulders'],
    secondary: ['Core', 'Glutes'],
    pattern: 'other',
    confidence: 'L',
  },
  {
    names: ['Lawn Mowing'],
    primary: ['Quads', 'Shoulders'],
    secondary: ['Core', 'Forearms', 'Calves'],
    pattern: 'other',
    confidence: 'L',
  },
  {
    names: ['NinjaCiti (Columbus, OH)'],
    primary: ['Forearms', 'Lats', 'Shoulders'],
    secondary: ['Core', 'Quads'],
    pattern: 'other',
    confidence: 'L',
  },

  // ── Mobility ─────────────────────────────────────────────────────────────────
  {
    names: ['Wall slides', 'Wall Angels'],
    primary: ['Shoulders', 'Upper Back'],
    secondary: ['Lower Back'],
    pattern: 'mobility',
    confidence: 'H',
  },

  // ── Stretching ───────────────────────────────────────────────────────────────
  {
    names: ['Pancake Stretch'],
    primary: ['Hamstrings'],
    secondary: ['Lower Back', 'Glutes'],
    pattern: 'stretching',
    confidence: 'H',
  },
  {
    names: ['Front split', 'Front split depth', 'Front split hold'],
    primary: ['Hamstrings', 'Hip Flexors'],
    secondary: ['Glutes', 'Quads'],
    pattern: 'stretching',
    confidence: 'H',
  },
  {
    names: ['Pigeon stretch', 'Figure-4 Stretch'],
    primary: ['Glutes'],
    secondary: ['Hip Flexors', 'Lower Back'],
    pattern: 'stretching',
    confidence: 'H',
  },
  {
    names: ['Hip Flexor stretch', 'Lunge Stretch'],
    primary: ['Hip Flexors'],
    secondary: ['Quads'],
    pattern: 'stretching',
    confidence: 'H',
  },
  {
    names: ['Calf Stretch'],
    primary: ['Calves'],
    secondary: [],
    pattern: 'stretching',
    confidence: 'H',
  },
  {
    names: ['Lat Stretch'],
    primary: ['Lats'],
    secondary: ['Shoulders'],
    pattern: 'stretching',
    confidence: 'H',
  },
  {
    names: ['Belt/Chest Stretch'],
    primary: ['Chest'],
    secondary: ['Shoulders', 'Biceps'],
    pattern: 'stretching',
    confidence: 'H',
  },
  {
    names: ['Side Neck Stretch'],
    primary: ['Traps'],
    secondary: [],
    pattern: 'stretching',
    confidence: 'M',
  },
  {
    names: ['Child pose'],
    primary: ['Lats', 'Lower Back'],
    secondary: ['Glutes', 'Shoulders'],
    pattern: 'stretching',
    confidence: 'H',
  },

  // ── Intentionally unmapped (empty primary → stays in Unmapped list) ──────────
  {
    names: ['Overcoming isometrics'],
    primary: [],
    secondary: [],
    pattern: 'other',
    confidence: 'L',
  },

  // ── Non-exercise import rows — excluded from both maps and Unmapped list ──────
  {
    names: [
      'Injuries', 'Load', 'Total weeks',
      'Mon 3/30', 'Mon 4/7', 'Sun 4/20', 'Thu 4/17',
      'Tue 4/15', 'Tue 4/8', 'Wed 4/16', 'Wed 4/9',
    ],
    ignore: true,
  },
];

// ─── Build lookup maps ────────────────────────────────────────────────────────

const _ignoredNames = SEED.filter((e): e is Extract<SeedEntry, { ignore: true }> => !!e.ignore)
  .flatMap((e) => e.names);
export const IGNORED_EXERCISES = new Set(_ignoredNames.map(normalizeExerciseName));

export const SUGGESTED_OVERRIDES: Record<string, SuggestedOverride> = {};
for (const entry of SEED) {
  if (entry.ignore) continue;
  if (!entry.primary.length) continue; // empty primary → stays unmapped
  const override: SuggestedOverride = {
    primaryMuscles: entry.primary as Muscle[],
    secondaryMuscles: entry.secondary as Muscle[],
    movementPattern: entry.pattern,
    confidence: entry.confidence,
  };
  for (const name of entry.names) {
    SUGGESTED_OVERRIDES[normalizeExerciseName(name)] = override;
  }
}
