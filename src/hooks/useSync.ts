import { useCallback, useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import { importFromNotion, syncPending, type SyncFailure } from '../db/sync';
import { humanizeSyncError } from '../utils/syncErrors';
import type { Category, Equipment } from '../types';

export interface SyncState {
  pendingCount: number;
  syncing: boolean;
  lastSync: number | null;
  error: string | null;
  failedEntries: SyncFailure[];
  sync: () => Promise<void>;
  fixEntry: (id: number, equipment?: Equipment, category?: Category) => Promise<void>;
  importing: boolean;
  importProgress: string | null;
  triggerImport: () => Promise<void>;
}

export function useSync(): SyncState {
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [failedEntries, setFailedEntries] = useState<SyncFailure[]>([]);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<string | null>(null);

  const pendingCount = useLiveQuery(
    () => db.sets.where('syncedAt').equals(0).count(),
    [],
    0,
  );

  const sync = useCallback(async () => {
    if (!navigator.onLine) return;
    setSyncing(true);
    setError(null);
    try {
      const { failed, errors } = await syncPending();
      setFailedEntries(errors);
      if (failed > 0) {
        setError(`${failed} set${failed === 1 ? '' : 's'} didn't reach Notion`);
      } else {
        setFailedEntries([]);
      }
      setLastSync(Date.now());
    } catch (e) {
      setError(humanizeSyncError(e instanceof Error ? e.message : ''));
    } finally {
      setSyncing(false);
    }
  }, []);

  const fixEntry = useCallback(async (id: number, equipment?: Equipment, category?: Category) => {
    await db.sets.update(id, { ...(equipment && { equipment }), ...(category && { category }) });
    setFailedEntries((prev) => prev.filter((f) => f.entry.id !== id));
    await sync();
  }, [sync]);

  const triggerImport = useCallback(async () => {
    if (importing || !navigator.onLine) return;
    setImporting(true);
    setImportProgress('Starting…');
    try {
      const count = await importFromNotion((done) => {
        setImportProgress(`Checking Notion… ${done} sets`);
      });
      setImportProgress(count > 0 ? `Added ${count} set${count === 1 ? '' : 's'} from Notion` : null);
      setTimeout(() => setImportProgress(null), 4000);
      if (count > 0) setLastSync(Date.now());
    } catch (e) {
      setError(`Couldn't load from Notion. ${humanizeSyncError(e instanceof Error ? e.message : String(e))}`);
      setImportProgress(null);
    } finally {
      setImporting(false);
    }
  }, [importing]);

  useEffect(() => {
    if (!navigator.onLine) return;
    void db.meta.get('notionImportedAt').then((meta) => {
      const lastImport = meta ? Number(meta.value) : 0;
      const hoursSince = (Date.now() - lastImport) / (1000 * 3600);
      // Auto-import on first open or if it's been more than 12 hours
      if (hoursSince > 12) void triggerImport();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (navigator.onLine) void sync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    window.addEventListener('online', sync);
    return () => window.removeEventListener('online', sync);
  }, [sync]);

  return {
    pendingCount: pendingCount ?? 0,
    syncing,
    lastSync,
    error,
    failedEntries,
    sync,
    fixEntry,
    importing,
    importProgress,
    triggerImport,
  };
}
