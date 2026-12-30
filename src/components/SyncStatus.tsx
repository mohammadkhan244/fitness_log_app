import { useEffect, useState } from 'react';
import { CATEGORIES, EQUIPMENTS } from '../constants';
import type { SyncState } from '../hooks/useSync';
import type { Category, Equipment } from '../types';
import { formatDay } from '../utils/logEntry';
import { humanizeSyncError } from '../utils/syncErrors';

const sets = (n: number) => `${n} set${n === 1 ? '' : 's'}`;

function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return online;
}

export default function SyncStatus({
  pendingCount, syncing, error, failedEntries,
  sync, fixEntry, importing, importProgress, triggerImport,
}: SyncState) {
  const online = useOnline();
  const [fixes, setFixes] = useState<Record<number, { equipment?: Equipment; category?: Category }>>({});

  let dot = 'bg-green-400';
  let label = 'All synced to Notion';
  if (!online) {
    dot = 'bg-gray-400';
    label = pendingCount > 0 ? `Offline. ${sets(pendingCount)} saved here, will sync later` : 'Offline. You can still log';
  } else if (importing) {
    dot = 'bg-blue-300 animate-pulse';
    label = importProgress ?? 'Checking Notion…';
  } else if (syncing) {
    dot = 'bg-yellow-300 animate-pulse';
    label = 'Syncing to Notion…';
  } else if (error) {
    dot = 'bg-red-400';
    label = error;
  } else if (importProgress) {
    label = importProgress;
  } else if (pendingCount > 0) {
    dot = 'bg-yellow-300';
    label = `${sets(pendingCount)} waiting to sync`;
  }

  const selectCls = 'w-full bg-gray-800 border border-gray-700 rounded-lg px-3 h-11 text-base text-gray-100';

  return (
    <header className="sticky top-0 z-20 bg-gray-900 border-b border-gray-800">
      <div className="max-w-lg mx-auto flex items-center gap-3 pl-4 pr-1 min-h-11 text-sm text-gray-300">
        <span aria-hidden="true" className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${dot}`} />
        <span role="status" className="flex-1 min-w-0 py-1">{label}</span>
        {online && !syncing && !importing && (
          <button
            type="button"
            onClick={() => { void sync().then(triggerImport); }}
            className="h-11 px-3 text-sm font-medium text-blue-300 hover:text-blue-200 flex-shrink-0"
          >
            {error ? 'Try again' : 'Sync now'}
          </button>
        )}
      </div>

      {failedEntries.length > 0 && (
        <div className="max-w-lg mx-auto max-h-[50vh] overflow-auto px-4 pb-3 space-y-3">
          {failedEntries.map(({ entry, message }) => {
            const id = entry.id!;
            const category = fixes[id]?.category ?? (entry.category || 'General');
            const equipment = fixes[id]?.equipment ?? entry.equipment;
            const fixable = /Category|Equipment/.test(message);
            return (
              <div key={entry.clientId} className="bg-gray-950 border border-gray-800 rounded-xl p-3 space-y-2">
                <p className="text-sm font-medium text-gray-100">
                  {entry.exercise}
                  <span className="font-normal text-gray-400"> · {formatDay(entry.date)}, set {entry.set ?? 1}</span>
                </p>
                <p className="text-sm text-red-300">{humanizeSyncError(message)}</p>
                {fixable && (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        aria-label="Category" value={category} className={selectCls}
                        onChange={(e) => setFixes((p) => ({ ...p, [id]: { ...p[id], category: e.target.value as Category } }))}
                      >
                        {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                      </select>
                      <select
                        aria-label="Equipment" value={equipment ?? ''} className={selectCls}
                        onChange={(e) => setFixes((p) => ({ ...p, [id]: { ...p[id], equipment: e.target.value as Equipment } }))}
                      >
                        <option value="" disabled>Equipment</option>
                        {EQUIPMENTS.map((eq) => <option key={eq}>{eq}</option>)}
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() => void fixEntry(id, equipment, category)}
                      className="w-full h-11 bg-blue-600 hover:bg-blue-500 rounded-lg text-base font-medium text-white"
                    >
                      Fix and sync
                    </button>
                  </>
                )}
                <details className="text-xs text-gray-400">
                  <summary className="cursor-pointer py-1">What Notion said</summary>
                  <p className="break-words">{message}</p>
                </details>
              </div>
            );
          })}
        </div>
      )}
    </header>
  );
}
