import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Menu, Moon, Sun } from 'lucide-react';

interface NavbarProps {
  onRefresh?: () => void;
  isRefreshing?: boolean;
  onToggleSidebar?: () => void;
}

const routeTitles: Record<string, { title: string; desc: string }> = {
  '/': { title: 'Overview', desc: 'Market snapshot and recent model activity' },
  '/prediction': { title: 'Make a prediction', desc: 'Get a NIFTY 50 price estimate' },
  '/model-lab': { title: 'Models', desc: 'Train and review your prediction models' },
  '/data-manager': { title: 'Datasets', desc: 'Inspect and manage historical market data' },
  '/history': { title: 'History', desc: 'Review past predictions and results' },
  '/settings': { title: 'Settings', desc: 'Workspace preferences and service diagnostics' },
};

export const Navbar: React.FC<NavbarProps> = ({ onToggleSidebar }) => {
  const location = useLocation();
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'));

  useEffect(() => {
    const saved = localStorage.getItem('stockpredict_theme');
    const dark = saved === 'dark';
    document.documentElement.classList.toggle('dark', dark);
    document.documentElement.classList.toggle('light', !dark);
    setIsDark(dark);
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    document.documentElement.classList.toggle('dark', next);
    document.documentElement.classList.toggle('light', !next);
    localStorage.setItem('stockpredict_theme', next ? 'dark' : 'light');
    setIsDark(next);
  };

  const current = routeTitles[location.pathname] || routeTitles['/'];
  return (
    <header className="app-header sticky top-0 z-20 flex min-h-[76px] items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        {onToggleSidebar && <button onClick={onToggleSidebar} className="rounded-md border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden" aria-label="Open sidebar navigation"><Menu className="h-[18px] w-[18px]" /></button>}
        <div className="min-w-0">
          <h1 className="truncate text-[17px] font-semibold tracking-tight text-slate-900">{current.title}</h1>
          <p className="mt-0.5 hidden truncate text-[12px] text-slate-500 sm:block">{current.desc}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 sm:gap-4">
        <button onClick={toggleTheme} className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-200 px-2.5 text-[12px] font-medium text-slate-600 transition-colors hover:bg-slate-50" title={isDark ? 'Switch to light mode' : 'Switch to dark mode'} aria-label="Toggle light and dark theme">
          {isDark ? <Sun className="h-4 w-4" strokeWidth={1.8} /> : <Moon className="h-4 w-4" strokeWidth={1.8} />}
          <span className="hidden sm:inline">{isDark ? 'Light' : 'Dark'} mode</span>
        </button>
      </div>
    </header>
  );
};
