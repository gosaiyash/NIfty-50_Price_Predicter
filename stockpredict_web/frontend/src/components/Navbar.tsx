import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { RefreshCw, Clock, Globe, CheckCircle2 } from 'lucide-react';

interface NavbarProps {
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({ onRefresh, isRefreshing = false }) => {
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
    '/': { title: 'Dashboard', desc: 'Live market overview, prediction telemetry and model capabilities' },
    '/prediction': { title: 'Prediction Studio', desc: 'Live market inference and historical backtesting against CSV datasets' },
    '/model-lab': { title: 'Model Lab', desc: 'Sequential multi-model batch training for all 6 StockPredict algorithms' },
    '/market-info': { title: 'Market Information', desc: 'Real-time NIFTY 50 telemetry and NSE session trading hours' },
    '/data-manager': { title: 'Data Manager', desc: 'Dataset file management, inspection, and technical indicator validation' },
    '/history': { title: 'Prediction History', desc: 'Historical evaluation ledger and optional trading feedback loop' },
    '/settings': { title: 'Settings', desc: 'Application configurations, SQLite storage stats, and system health' },
  };

  const current = routeTitles[location.pathname] || { title: 'StockPredict', desc: 'AI Market Prediction' };

  return (
    <header className="h-20 border-b border-slate-800/80 bg-slate-900/60 backdrop-blur-md sticky top-0 z-20 px-8 flex items-center justify-between">
      {/* Title & Description */}
      <div>
        <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
          {current.title}
        </h2>
        <p className="text-xs text-slate-400">{current.desc}</p>
      </div>

      {/* Action and status pill bar */}
      <div className="flex items-center gap-3">
        {/* Clock Pill */}
        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800/70 border border-slate-700/50 text-xs font-mono text-slate-300">
          <Clock className="w-3.5 h-3.5 text-indigo-400" />
          <span>{timeStr || 'Loading clock…'}</span>
        </div>

        {/* Live Indicator */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800/70 border border-slate-700/50 text-xs text-slate-300">
          <Globe className="w-3.5 h-3.5 text-cyan-400" />
          <span>NIFTY 50 • 1m</span>
        </div>

        {/* Refresh Button */}
        {onRefresh && (
          <button
            onClick={onRefresh}
            disabled={isRefreshing}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 active:bg-brand-700 text-white text-xs font-medium transition-all duration-150 disabled:opacity-50 shadow-sm"
            title="Refresh latest data"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        )}
      </div>
    </header>
  );
};
