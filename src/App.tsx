import { useEffect } from 'react';
import { AppProvider, LIBRARY_TABS, useApp } from './store';
import Sidebar from './components/Sidebar';
import ErrorBoundary from './components/ErrorBoundary';
import PaletteSummary from './components/PaletteSummary';
import ModeGuide from './components/ModeGuide';
import { Toasts } from './components/ui';
import Workbench from './pages/Workbench';
import { CalendarPage, FavoritesPage } from './components/LibraryPages';
import { ChartPage, GradientPage, WheelPage } from './components/LabPages';
import PaintingWorkbench from './pages/PaintingWorkbench';
import SchemePage from './pages/SchemePage';
import PalettePage from './pages/PalettePage';
import BoardPage from './pages/BoardPage';
import LibraryPage from './pages/LibraryPage';
import SettingsPage from './pages/SettingsPage';
import ColorMaterialsPage from './pages/ColorMaterialsPage';


function Shell() {
  const { activeTab, appMode, iaMode, sidebarCollapsed, setSidebarCollapsed } = useApp();
  const isLibrarySpace = LIBRARY_TABS.includes(activeTab);
  const hideSummary = isLibrarySpace || (appMode === 'painting' && iaMode === 'minimal');

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeTab]);

  return (
    <div className={`app-shell${sidebarCollapsed ? ' is-collapsed' : ''}`}>
      <button
        type="button"
        className="mobile-nav-btn"
        aria-label="打开导航"
        aria-expanded={!sidebarCollapsed}
        onClick={() => setSidebarCollapsed(false)}
      >
        <span aria-hidden="true">☰</span>
      </button>
      <Sidebar />
      {sidebarCollapsed ? null : (
        <div
          className="sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setSidebarCollapsed(true)}
        />
      )}
      <main className="main">
        {hideSummary ? null : <PaletteSummary />}
        {isLibrarySpace ? null : <ModeGuide key={appMode} />}
        <ErrorBoundary>
          {isLibrarySpace ? <ColorMaterialsPage /> : appMode === 'design' ? (
            <>
              {activeTab === 'workbench' ? <Workbench /> : null}
              {activeTab === 'favorites' ? <FavoritesPage /> : null}
              {activeTab === 'calendar' ? <CalendarPage /> : null}
              {activeTab === 'charts' ? <ChartPage /> : null}
              {activeTab === 'gradient' ? <GradientPage /> : null}
              {activeTab === 'wheel' ? <WheelPage /> : null}
              {activeTab === 'settings' ? <SettingsPage /> : null}
            </>
          ) : (
            <>
              {activeTab === 'scheme' ? (
                iaMode === 'minimal' ? <PalettePage /> : <SchemePage />
              ) : null}
              {activeTab === 'pick' ? <PaintingWorkbench /> : null}
              {activeTab === 'palette' ? <BoardPage /> : null}
              {activeTab === 'library' ? <LibraryPage /> : null}

              {activeTab === 'settings' ? <SettingsPage /> : null}
            </>
          )}
        </ErrorBoundary>
      </main>
      <Toasts />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}