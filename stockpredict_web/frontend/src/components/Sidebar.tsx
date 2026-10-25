import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Gauge,
  Crosshair,
  BrainCircuit,
  CandlestickChart,
  Database,
  ScrollText,
  SlidersHorizontal,
  Activity,
  Server,
  X,
  ShieldCheck,
} from 'lucide-react';

interface SidebarProps {
  backendReady?: boolean;
  isOpen?: boolean;
  onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  backendReady = true,
  isOpen = false,
  onClose,
}) => {
  const navItems = [
    { name: 'Dashboard', path: '/', icon: Gauge },
    { name: 'Prediction', path: '/prediction', icon: Crosshair },
    { name: 'Model Lab', path: '/model-lab', icon: BrainCircuit },
    { name: 'Market Info', path: '/market-info', icon: CandlestickChart },
    { name: 'Data Manager', path: '/data-manager', icon: Database },
    { name: 'History', path: '/history', icon: ScrollText },
    { name: 'Settings', path: '/settings', icon: SlidersHorizontal },
  ];

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40 lg:hidden transition-opacity duration-200"
          onClick={onClose}
        />
      )}

      {/* Main Sidebar (Drawer on mobile, fixed on desktop) */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 lg:z-30 w-64 h-screen bg-white dark:bg-[#090d16] border-r border-slate-200 dark:border-slate-800/90 flex flex-col select-none transition-transform duration-200 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className="p-5 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-brand-600 via-emerald-500 to-teal-400 flex items-center justify-center text-white shadow-md shadow-brand-500/20">
              <Activity className="w-5 h-5 text-white stroke-[2.5]" />
            </div>
            <div>
              <h1 className="font-bold text-base tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5">
                NIFTY 50
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-brand-50 text-brand-700 border border-brand-200 dark:bg-brand-500/20 dark:text-brand-300 dark:border-brand-500/30 font-semibold">
                  QUANT
                </span>
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Price Prediction Studio</p>
            </div>
          </div>

          {/* Close button on mobile */}
          {onClose && (
            <button
              onClick={onClose}
              className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800/80 transition"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 p-3.5 space-y-1.5 overflow-y-auto">
          <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest px-3 mb-2 font-mono">
            Navigation Menu
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => onClose && onClose()}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all duration-150 ${
                    isActive
                      ? 'bg-brand-50 text-brand-700 border border-brand-200 dark:bg-brand-500/15 dark:text-brand-300 dark:border-brand-500/30 shadow-sm font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800/60 border border-transparent'
                  }`
                }
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                <span>{item.name}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Footer System Status */}
        <div className="p-3.5 border-t border-slate-200 dark:border-slate-800/80 bg-slate-50/80 dark:bg-[#060a12]/80">
          <div className="rounded-lg p-3 text-xs space-y-2 bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/60 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5 text-[11px]">
                <Server className="w-3.5 h-3.5 text-slate-400" /> Backend API
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
                {backendReady ? 'Online' : 'Connecting'}
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/60 pt-2 font-mono">
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-brand-600 dark:text-brand-400" /> Verified
              </span>
              <span className="text-slate-700 dark:text-slate-300 font-medium">6 Multi-Models</span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};

