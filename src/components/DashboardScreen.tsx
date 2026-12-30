import { useState } from 'react';
import { useDashboardData } from '../hooks/useDashboardData';
import { useBodyMap } from '../hooks/useBodyMap';
import BenchmarkChart from './charts/BenchmarkChart';
import ConsistencyGrid from './charts/ConsistencyGrid';
import WeekDetail from './WeekDetail';
import ProgressTab from './ProgressTab';
import DailyFocusCard from './DailyFocusCard';
import MuscleOverrideEditor from './MuscleOverrideEditor';

type Section = 'overview' | 'progress' | 'benchmarks';

const SECTIONS: Array<{ id: Section; label: string }> = [
  { id: 'overview',    label: 'Overview'    },
  { id: 'progress',   label: 'Progress'    },
  { id: 'benchmarks', label: 'Benchmarks'  },
];

export default function DashboardScreen({ sync }: { sync: () => Promise<void> }) {
  const [section, setSection] = useState<Section>('overview');
  const [selectedWeek, setSelectedWeek] = useState<number | null>(null);
  const [editingExercise, setEditingExercise] = useState<string | null>(null);
  const data = useDashboardData();
  const { strength: bodyMapData, mobility, patternConflicts } = useBodyMap();
  // Strength and mobility each keep their own list; show one, with sets combined.
  const unmapped = Array.from(
    [...bodyMapData.unmapped, ...mobility.unmapped].reduce(
      (m, u) => m.set(u.name, (m.get(u.name) ?? 0) + u.sets),
      new Map<string, number>(),
    ),
    ([name, sets]) => ({ name, sets }),
  );

  return (
    <div className="max-w-lg mx-auto">
      {/* Tab bar */}
      <div
        className="flex border-b border-gray-800 sticky top-11 bg-gray-950 z-10 overflow-x-auto"
        style={{ scrollbarWidth: 'none' }}
      >
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            onClick={() => setSection(s.id)}
            className={`flex-1 h-11 text-sm font-medium whitespace-nowrap transition-colors ${
              section === s.id
                ? 'text-white border-b-2 border-white'
                : 'text-gray-400 hover:text-gray-300'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="p-4 space-y-6">
        {section !== 'progress' && data.loading && (
          <div className="text-xs text-gray-400 text-center py-8">
            Loading {data.totalSets > 0 ? `${data.totalSets} sets` : 'data'}…
          </div>
        )}

        {section !== 'progress' && !data.loading && data.totalSets === 0 && (
          <div className="text-xs text-gray-400 text-center py-8">
            No workouts here yet. Log one, or tap Sync now to bring in your Notion history.
          </div>
        )}

        {/* Overview */}
        {section === 'overview' && !data.loading && data.totalSets > 0 && (
          <div className="space-y-6">
            {unmapped.length > 0 && (
              <section className="rounded-2xl border border-amber-800 bg-amber-950/40 p-4">
                <h2 className="text-base font-semibold text-amber-200">
                  {unmapped.length} exercise{unmapped.length === 1 ? " hasn't" : "s haven't"} been assigned muscles yet
                </h2>
                <p className="text-sm text-gray-300 mb-2">Tap one to choose its muscles. Past sets will count too.</p>
                {unmapped.map(({ name, sets }) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setEditingExercise(name)}
                    className="w-full min-h-11 flex items-center justify-between gap-3 border-t border-amber-900/60 text-left"
                  >
                    <span className="text-sm text-gray-100">{name}</span>
                    <span className="text-sm text-gray-300 flex-shrink-0">{sets} set{sets !== 1 ? 's' : ''} ›</span>
                  </button>
                ))}
              </section>
            )}

            <DailyFocusCard bodyMap={bodyMapData} week={data.maxWeek} />

            <div>
              <SectionTitle>Workout calendar</SectionTitle>
              <p className="text-xs text-gray-400 mb-3">
                Each cell = one week. Brighter = more sets. Tap to drill in.
              </p>
              <ConsistencyGrid
                weeks={data.weeks}
                totalWeeks={data.maxWeek}
                onWeekClick={setSelectedWeek}
                selectedWeek={selectedWeek}
              />
            </div>

            <Stat label="Total sets logged"  value={String(data.totalSets)} />
            <Stat label="Weeks active"       value={String(data.weeks.filter((w) => w.totalSets > 0).length)} />
            <Stat label="Exercises tracked"  value={String(data.allExercises.length)} />

            {patternConflicts.length > 0 && (
              <details>
                <summary className="min-h-11 flex items-center cursor-pointer text-sm text-gray-300">
                  {patternConflicts.length} exercise{patternConflicts.length === 1 ? '' : 's'} logged differently than expected ›
                </summary>
                <p className="text-sm text-gray-400 mb-2">
                  How these were logged (reps or timed) doesn't match their movement pattern. They still count. Tap one to change its pattern.
                </p>
                {patternConflicts.map(({ exercise, detail }) => (
                  <button key={exercise} type="button" onClick={() => setEditingExercise(exercise)} className="block w-full text-left py-3 border-b border-gray-900">
                    <span className="text-xs text-gray-300">{exercise}</span>
                    <span className="text-xs text-gray-400 block mt-0.5">{detail}</span>
                  </button>
                ))}
              </details>
            )}
          </div>
        )}

        {/* Progress */}
        {section === 'progress' && (
          <div className="space-y-4">
            <SectionTitle>Exercise history</SectionTitle>
            <ProgressTab />
          </div>
        )}

        {/* Benchmarks */}
        {section === 'benchmarks' && !data.loading && (
          <div className="space-y-4">
            <SectionTitle>Personal bests over time</SectionTitle>
            {data.benchmarks.length === 0 ? (
              <p className="text-xs text-gray-400">
                No personal best data yet. Log a set with Category "Benchmark" to track it here.
              </p>
            ) : (
              data.benchmarks.map((s) => <BenchmarkChart key={s.exercise} series={s} />)
            )}
          </div>
        )}
      </div>

      {selectedWeek !== null && (
        <WeekDetail week={selectedWeek} sync={sync} onClose={() => setSelectedWeek(null)} />
      )}

      {editingExercise !== null && (
        <MuscleOverrideEditor
          exerciseName={editingExercise}
          onClose={() => setEditingExercise(null)}
        />
      )}
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="text-sm font-semibold text-gray-200 mb-2">{children}</h2>;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-gray-900">
      <span className="text-xs text-gray-400">{label}</span>
      <span className="text-sm font-medium text-gray-200">{value}</span>
    </div>
  );
}
