import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { RefreshCw, Clock, Menu, Sun, Moon } from 'lucide-react';

interface NavbarProps {
  onRefresh?: () => void;
  isRefreshing?: boolean;
  onToggleSidebar?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  onRefresh,
  isRefreshing = false,
  onToggleSidebar,
}) => {
  const location = useLocation();
  const [timeStr, setTimeStr] = useState<string>('');
  const [isDark, setIsDark] = useState<boolean>(() => {
    return document.documentElement.classList.contains('dark');
  });

  useEffect(() => {
    // Respect stored theme; default to light mode
    const saved = localStorage.getItem('stockpredict_theme');
    if (saved === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
      setIsDark(true);
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      setIsDark(false);
    }
  }, []);

  const toggleTheme = () => {
    if (isDark) {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      localStorage.setItem('stockpredict_theme', 'light');
      setIsDark(false);
    } else {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
      localStorage.setItem('stockpredict_theme', 'dark');
      setIsDark(true);
    }
  };

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTimeStr(
        now.toLocaleTimeString('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        }) + ' IST'
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const routeTitles: Record<string, { title: string; desc: string }> = {
    '/': { title: 'Dashboard', desc: 'Real-time market telemetry, predictions & model status' },
    '/prediction': { title: 'Prediction Studio', desc: 'Live market inference & historical replay backtesting' },
    '/model-lab': { title: 'Model Lab', desc: 'Sequential multi-model batch training for all 6 algorithms' },
    '/market-info': { title: 'Market Information', desc: 'Live NIFTY 50 telemetry & NSE trading session status' },
    '/data-manager': { title: 'Data Manager', desc: 'Dataset management, CSV inspection & feature validation' },
    '/history': { title: 'Prediction History', desc: 'Audit ledger of evaluated predictions & user feedback' },
    '/settings': { title: 'Settings', desc: 'System configuration, SQLite storage & service diagnostics' },
  };

  const current = routeTitles[location.pathname] || { title: 'StockPredict', desc: 'AI Market Prediction' };

  return (
    <header className="h-16 sm:h-20 border-b border-slate-200 dark:border-slate-800/80 bg-white/90 dark:bg-[#070a12]/80 backdrop-blur-md sticky top-0 z-20 px-4 sm:px-6 md:px-8 flex items-center justify-between gap-3 transition-colors duration-200">
      {/* Title, Mobile Toggle & Description */}
      <div className="flex items-center gap-3 min-w-0">
        {onToggleSidebar && (
          <button
            onClick={onToggleSidebar}
            className="lg:hidden p-2 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition"
            aria-label="Open sidebar navigation"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg md:text-xl font-bold tracking-tight text-slate-900 dark:text-white truncate">
            {current.title}
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate hidden xs:block sm:block">
            {current.desc}
          </p>
        </div>
      </div>

      {/* Action and status pill bar */}
      <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
        {/* Clock Pill */}
        <div className="hidden sm:flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-700 dark:text-slate-300">
          <Clock className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
          <span className="tabular-nums font-medium">{timeStr || 'Loading…'}</span>
        </div>

        {/* Live Indicator */}
        <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 font-mono">
          <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse flex-shrink-0" />
          <span className="hidden md:inline font-semibold">NIFTY 50</span>
          <span className="text-[11px] text-slate-400">1m</span>
        </div>

        {/* Light / Dark Mode Toggle */}
        <button
          onClick={toggleTheme}
          className="flex items-center gap-1.5 p-2 sm:px-3 sm:py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-medium transition"
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label="Toggle light/dark theme"
        >
          {isDark ? (
            <>
              <Sun className="w-4 h-4 text-amber-400" />
              <span className="hidden sm:inline font-mono">Light</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-slate-700" />
              <span className="hidden sm:inline font-mono">Dark</span>
            </>
          )}
        </button>

        {/* Refresh Button */}
        {onRefresh && (
          <button
            onClick={onRefresh}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 active:bg-brand-700 text-white text-xs font-bold font-mono transition-all duration-150 disabled:opacity-50 shadow-sm shadow-brand-500/20"
            title="Refresh latest data"
          >
            <RefreshCw className={`w-3.5 h-3.5 stroke-[2.5] ${isRefreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        )}
      </div>
    </header>
  );
};

