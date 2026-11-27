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

export default function DashboardScreen() {
  const [section, setSection] = useState<Section>('overview');
  const [selectedWeek, setSelectedWeek] = useState<number | null>(null);
  const [editingExercise, setEditingExercise] = useState<string | null>(null);
  const data = useDashboardData();
  const { strength: bodyMapData, patternConflicts } = useBodyMap();

  return (
    <div className="max-w-lg mx-auto">
      {/* Tab bar */}
      <div
        className="flex border-b border-gray-800 sticky top-0 bg-gray-950 z-10 overflow-x-auto"
        style={{ scrollbarWidth: 'none' }}
      >
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            onClick={() => setSection(s.id)}
            className={`flex-1 py-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
              section === s.id
                ? 'text-white border-b-2 border-white'
                : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="p-4 space-y-6">
        {section !== 'progress' && data.loading && (
          <div className="text-xs text-gray-600 text-center py-8">
            Loading {data.totalSets > 0 ? `${data.totalSets} sets` : 'data'}…
          </div>
        )}

        {section !== 'progress' && !data.loading && data.totalSets === 0 && (
          <div className="text-xs text-gray-600 text-center py-8">
            No data yet — log a session or wait for the import to finish.
          </div>
        )}

        {/* Overview */}
        {section === 'overview' && !data.loading && data.totalSets > 0 && (
          <div className="space-y-6">
            <DailyFocusCard bodyMap={bodyMapData} week={data.maxWeek} />

            <div>
              <SectionTitle>65-Week Training Map</SectionTitle>
              <p className="text-xs text-gray-500 mb-3">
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

            {bodyMapData.unmapped.length > 0 && (
              <div>
                <SectionTitle>Unmapped Exercises</SectionTitle>
                <p className="text-xs text-gray-500 mb-3">
                  These exercises have no muscle mapping. Tap to define one.
                </p>
                {bodyMapData.unmapped.map(({ name, sets }) => (
                  <button
                    key={name}
                    onClick={() => setEditingExercise(name)}
                    className="w-full flex items-center justify-between py-2 border-b border-gray-900 text-left"
                  >
                    <span className="text-xs text-gray-300">{name}</span>
                    <span className="text-xs text-gray-500">{sets} set{sets !== 1 ? 's' : ''} ›</span>
                  </button>
                ))}
              </div>
            )}

            {patternConflicts.length > 0 && (
              <div>
                <SectionTitle>Classification Conflicts</SectionTitle>
                <p className="text-xs text-gray-500 mb-3">
                  These exercises have a movement pattern that disagrees with how they were logged (reps vs. timed/no-load).
                </p>
                {patternConflicts.map(({ exercise, detail }) => (
                  <div key={exercise} className="py-2 border-b border-gray-900">
                    <span className="text-xs text-gray-300">{exercise}</span>
                    <span className="text-xs text-gray-600 block mt-0.5">{detail}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Progress */}
        {section === 'progress' && (
          <div className="space-y-4">
            <SectionTitle>Exercise Progression</SectionTitle>
            <ProgressTab />
          </div>
        )}

        {/* Benchmarks */}
        {section === 'benchmarks' && !data.loading && (
          <div className="space-y-4">
            <SectionTitle>Benchmark Progression</SectionTitle>
            {data.benchmarks.length === 0 ? (
              <p className="text-xs text-gray-600">
                No benchmark data yet. Log sets with Category = "Benchmark" to see charts here.
              </p>
            ) : (
              data.benchmarks.map((s) => <BenchmarkChart key={s.exercise} series={s} />)
            )}
          </div>
        )}
      </div>

      {selectedWeek !== null && (
        <WeekDetail week={selectedWeek} onClose={() => setSelectedWeek(null)} />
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
      <span className="text-xs text-gray-500">{label}</span>
      <span className="text-sm font-medium text-gray-200">{value}</span>
    </div>
  );
}
