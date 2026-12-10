/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './components/AppShell';
import { SplashScreen } from './components/SplashScreen';
import { GetNumberView } from './components/GetNumberView';
import { TrafficLeaderboardView } from './components/TrafficLeaderboardView';
import { ToolsView } from './components/ToolsView';
import { WalletInfoView } from './components/WalletInfoView';

function MainWorkspace() {
  const { activeTab } = useApp();
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') !== '1';
  });

  useEffect(() => {
    if (!showSplash) return;
    const safetyTimer = setTimeout(() => {
      setShowSplash(false);
    }, 2000);
    return () => clearTimeout(safetyTimer);
  }, [showSplash]);

  return (
    <>
      <AnimatePresence>
        {showSplash && <SplashScreen onDone={() => setShowSplash(false)} />}
      </AnimatePresence>

      <AppShell>
        {activeTab === 'numbers' && <GetNumberView />}
        {activeTab === 'traffic' && <TrafficLeaderboardView />}
        {activeTab === 'tools' && <ToolsView />}
        {activeTab === 'wallet' && <WalletInfoView />}
      </AppShell>
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <MainWorkspace />
      </AppProvider>
    </ErrorBoundary>
  );
}
