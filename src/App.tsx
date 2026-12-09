/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './components/AppShell';
import { GetNumberView } from './components/GetNumberView';
import { TrafficLeaderboardView } from './components/TrafficLeaderboardView';
import { ToolsView } from './components/ToolsView';
import { WalletInfoView } from './components/WalletInfoView';
import { AdminPanelView } from './components/AdminPanelView';

function MainWorkspace() {
  const { activeTab, isAdmin } = useApp();

  return (
    <AppShell>
      {activeTab === 'numbers' && <GetNumberView />}
      {activeTab === 'traffic' && <TrafficLeaderboardView />}
      {activeTab === 'tools' && <ToolsView />}
      {activeTab === 'wallet' && <WalletInfoView />}
      {activeTab === 'admin' && isAdmin && <AdminPanelView />}
    </AppShell>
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
