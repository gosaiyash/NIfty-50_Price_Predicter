import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Sidebar } from './components/Sidebar';
import { Navbar } from './components/Navbar';
import { DashboardPage } from './pages/DashboardPage';
import { PredictionPage } from './pages/PredictionPage';
import { ModelLabPage } from './pages/ModelLabPage';
import { MarketInfoPage } from './pages/MarketInfoPage';
import { DataManagerPage } from './pages/DataManagerPage';
import { HistoryPage } from './pages/HistoryPage';
import { SettingsPage } from './pages/SettingsPage';

export const App: React.FC = () => {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  return (
    <BrowserRouter>
      <div className="flex min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)] font-sans selection:bg-brand-500/30 selection:text-brand-700 dark:selection:text-brand-200 transition-colors duration-200">
        {/* Navigation Sidebar with Mobile Drawer */}
        <Sidebar
          backendReady={true}
          isOpen={isMobileSidebarOpen}
          onClose={() => setIsMobileSidebarOpen(false)}
        />

        {/* Content Area */}
        <div className="flex-1 flex flex-col min-w-0">
          <Navbar onToggleSidebar={() => setIsMobileSidebarOpen((prev) => !prev)} />
          <main className="flex-1 p-3.5 sm:p-5 md:p-8 max-w-7xl w-full mx-auto overflow-x-hidden">
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/prediction" element={<PredictionPage />} />
              <Route path="/model-lab" element={<ModelLabPage />} />
              <Route path="/market-info" element={<MarketInfoPage />} />
              <Route path="/data-manager" element={<DataManagerPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </div>
    </BrowserRouter>
  );
};

export default App;

