import React from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Gauge, Crosshair, BrainCircuit, Database,
  ScrollText, SlidersHorizontal, Activity, X,
} from 'lucide-react';

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen = false, onClose }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const navItems = [
    { name: 'Overview', path: '/', icon: Gauge },
    { name: 'Make a prediction', path: '/prediction', icon: Crosshair },
    { name: 'Models', path: '/model-lab', icon: BrainCircuit },
    { name: 'Datasets', path: '/data-manager', icon: Database },
    { name: 'History', path: '/history', icon: ScrollText },
    { name: 'Settings', path: '/settings', icon: SlidersHorizontal },
  ];

  return (
    <>
      {isOpen && <button aria-label="Close navigation" className="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-[2px] lg:hidden" onClick={onClose} />}
      <aside className={`app-sidebar fixed lg:sticky top-0 left-0 z-50 lg:z-30 h-screen w-[250px] shrink-0 border-r border-slate-200 bg-white flex flex-col transition-transform duration-200 ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="flex h-[76px] items-center justify-between border-b border-slate-200 px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-700 text-white">
              <Activity className="h-[18px] w-[18px]" strokeWidth={2} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[14px] font-bold tracking-tight text-slate-900">Nifty 50</span>
              </div>
            </div>
          </div>
          {onClose && <button onClick={onClose} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden" aria-label="Close menu"><X className="h-5 w-5" /></button>}
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-6">
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[.14em] text-slate-400">Workspace</p>
          <div className="space-y-1">
            {navItems.map(({ name, path, icon: Icon }) => (
              <React.Fragment key={path}>
                <NavLink to={path} end={path === '/'} onClick={onClose} className={({ isActive }) => `group relative flex items-center gap-3 rounded-md border px-3 py-[9px] text-[13px] transition-colors ${isActive ? 'border-brand-200 bg-brand-50 font-semibold text-brand-800 dark:border-brand-800 dark:bg-brand-950 dark:text-brand-200' : 'border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}>
                  <Icon className="h-[17px] w-[17px] shrink-0 opacity-80" strokeWidth={1.8} />
                  <span>{name}</span>
                </NavLink>
                {path === '/prediction' && location.pathname === '/prediction' && (
                  <div className="ml-8 mt-1 mb-2 space-y-1 border-l border-slate-200 pl-3">
                    <button type="button" onClick={() => { navigate('/prediction?mode=live'); onClose?.(); }} className={`block w-full rounded-md px-2.5 py-2 text-left text-[12px] transition-colors ${location.search !== '?mode=historical' ? 'bg-brand-50 font-semibold text-brand-800 dark:bg-brand-950 dark:text-brand-200' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`} aria-current={location.search !== '?mode=historical' ? 'page' : undefined}>Live prediction</button>
                    <button type="button" onClick={() => { navigate('/prediction?mode=historical'); onClose?.(); }} className={`block w-full rounded-md px-2.5 py-2 text-left text-[12px] transition-colors ${location.search === '?mode=historical' ? 'bg-brand-50 font-semibold text-brand-800 dark:bg-brand-950 dark:text-brand-200' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`} aria-current={location.search === '?mode=historical' ? 'page' : undefined}>Test past data</button>
                  </div>
                )}
                {path === '/model-lab' && location.pathname === '/model-lab' && (
                  <div className="ml-8 mt-1 mb-2 space-y-1 border-l border-slate-200 pl-3">
                    <button type="button" onClick={() => { navigate('/model-lab?mode=standard'); onClose?.(); }} className={`block w-full rounded-md px-2.5 py-2 text-left text-[12px] transition-colors ${location.search !== '?mode=advanced' ? 'bg-brand-50 font-semibold text-brand-800 dark:bg-brand-950 dark:text-brand-200' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`} aria-current={location.search !== '?mode=advanced' ? 'page' : undefined}>Standard training</button>
                    <button type="button" onClick={() => { navigate('/model-lab?mode=advanced'); onClose?.(); }} className={`block w-full rounded-md px-2.5 py-2 text-left text-[12px] transition-colors ${location.search === '?mode=advanced' ? 'bg-brand-50 font-semibold text-brand-800 dark:bg-brand-950 dark:text-brand-200' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`} aria-current={location.search === '?mode=advanced' ? 'page' : undefined}>Advanced training</button>
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>
        </nav>

      </aside>
    </>
  );
};
