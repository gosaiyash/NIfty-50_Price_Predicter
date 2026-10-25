import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { RefreshCw, Clock, Globe, Menu, ShieldCheck } from 'lucide-react';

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
    <header className="h-16 sm:h-20 border-b border-slate-800/80 bg-[#070a12]/80 backdrop-blur-md sticky top-0 z-20 px-4 sm:px-6 md:px-8 flex items-center justify-between gap-3">
      {/* Title, Mobile Toggle & Description */}
      <div className="flex items-center gap-3 min-w-0">
        {onToggleSidebar && (
          <button
            onClick={onToggleSidebar}
            className="lg:hidden p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800 transition"
            aria-label="Open sidebar navigation"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg md:text-xl font-bold tracking-tight text-white truncate">
            {current.title}
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-400 truncate hidden xs:block sm:block">
            {current.desc}
          </p>
        </div>
      </div>

      {/* Action and status pill bar */}
      <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
        {/* Clock Pill */}
        <div className="hidden sm:flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-900/90 border border-slate-800 text-xs font-mono text-slate-300">
          <Clock className="w-3.5 h-3.5 text-amber-400" />
          <span className="tabular-nums">{timeStr || 'Loading…'}</span>
        </div>

        {/* Live Indicator */}
        <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-900/90 border border-slate-800 text-xs text-slate-300 font-mono">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse flex-shrink-0" />
          <span className="hidden md:inline">NIFTY 50</span>
          <span className="text-[11px] text-slate-400">1m</span>
        </div>

        {/* Refresh Button */}
        {onRefresh && (
          <button
            onClick={onRefresh}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 active:bg-brand-700 text-obsidian-950 text-xs font-bold font-mono transition-all duration-150 disabled:opacity-50 shadow-sm shadow-brand-500/20"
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

