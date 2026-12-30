import { useEffect, useState } from 'react';
import CapabilitiesScreen from './components/CapabilitiesScreen';
import DashboardScreen from './components/DashboardScreen';
import ErrorBoundary from './components/ErrorBoundary';
import InsightsScreen from './components/InsightsScreen';
import LogScreen from './components/LogScreen';
import ScienceScreen from './components/ScienceScreen';
import SyncStatus from './components/SyncStatus';
import { useCapabilityBadge } from './hooks/useBadge';
import { useSync } from './hooks/useSync';

type Tab = 'log' | 'dashboard' | 'insights' | 'capabilities' | 'science';

const TABS: Array<{ id: Tab; label: string; icon: string }> = [
  { id: 'log', label: 'Log', icon: 'M12 5v14M5 12h14' },
  { id: 'dashboard', label: 'Dashboard', icon: 'M5 20v-7M12 20V4M19 20v-10' },
  { id: 'insights', label: 'Insights', icon: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5.9 1 .9 1.6h5.2c0-.6.3-1.1.9-1.6A6 6 0 0 0 12 3z' },
  { id: 'capabilities', label: 'Capabilities', icon: 'M4 12l5 5L20 6' },
  { id: 'science', label: 'Science', icon: 'M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2zM4 20a2 2 0 0 0 2 1h13' },
];

// Extend Navigator type for Web App Badging API (not yet in all TS lib versions)
declare global {
  interface Navigator {
    setAppBadge?(count?: number): Promise<void>;
    clearAppBadge?(): Promise<void>;
  }
}

export default function App() {
  const syncState = useSync();
  const [tab, setTab] = useState<Tab>('log');
  const [scienceTarget, setScienceTarget] = useState<string | undefined>(undefined);
  const [capabilitiesTarget, setCapabilitiesTarget] = useState<string | undefined>(undefined);

  const { hasBadge, badgeLabel, badgeCapabilityId, acknowledge } = useCapabilityBadge();

  // Sync badge count to PWA app icon via Web App Badging API
  useEffect(() => {
    if (hasBadge) {
      navigator.setAppBadge?.(1)?.catch(() => {});
    } else {
      navigator.clearAppBadge?.()?.catch(() => {});
    }
  }, [hasBadge]);

  function navigateToScience(capabilityId: string) {
    setScienceTarget(capabilityId);
    setTab('science');
  }

  function navigateToCapabilities(capabilityId: string) {
    setCapabilitiesTarget(capabilityId);
    acknowledge();
    setTab('capabilities');
  }

  return (
    <ErrorBoundary>
    <div className="min-h-screen bg-gray-950 text-gray-100 flex flex-col">
      <SyncStatus {...syncState} />

      <div
        className="flex-1"
        style={{ paddingBottom: 'calc(var(--nav-h) + env(safe-area-inset-bottom, 0px))' }}
      >
        {/* One boundary per tab: a broken screen never takes down the others. */}
        <ErrorBoundary key={tab}>
        {tab === 'log' && <LogScreen sync={syncState.sync} />}
        {tab === 'dashboard' && <DashboardScreen sync={syncState.sync} />}
        {tab === 'insights' && (
          <InsightsScreen
            onNavigateToCapabilities={navigateToCapabilities}
            onNavigateToScience={navigateToScience}
            hasBadge={hasBadge}
          />
        )}
        {tab === 'capabilities' && (
          <CapabilitiesScreen
            onNavigateToScience={navigateToScience}
            targetId={capabilitiesTarget}
            badgeCapabilityId={badgeCapabilityId}
          />
        )}
        {tab === 'science' && <ScienceScreen targetId={scienceTarget} />}
        </ErrorBoundary>
      </div>

      <nav
        aria-label="Main"
        className="fixed bottom-0 inset-x-0 z-20 bg-gray-900 border-t border-gray-800"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="flex max-w-lg mx-auto h-[var(--nav-h)]">
          {TABS.map(({ id, label, icon }) => {
            const showBadge = id === 'capabilities' && hasBadge;
            return (
              <button
                key={id}
                type="button"
                aria-current={tab === id ? 'page' : undefined}
                onClick={() => {
                  if (id === 'capabilities') acknowledge();
                  if (id !== 'science') setScienceTarget(undefined);
                  if (id !== 'capabilities') setCapabilitiesTarget(undefined);
                  setTab(id);
                  window.scrollTo(0, 0);
                }}
                className={`flex-1 min-w-0 text-xs font-medium flex flex-col items-center justify-center gap-1 ${
                  tab === id ? 'text-blue-300' : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                <span className="relative">
                  <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={icon} />
                  </svg>
                  {showBadge && <span className="absolute -top-0.5 -right-1 w-2.5 h-2.5 bg-red-500 rounded-full" />}
                </span>
                {label}
                {showBadge && <span className="sr-only">, new: {badgeLabel}</span>}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
    </ErrorBoundary>
  );
}
