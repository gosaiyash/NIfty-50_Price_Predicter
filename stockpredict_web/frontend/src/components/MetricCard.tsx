import React from 'react';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  badge?: string;
  badgePositive?: boolean;
  icon?: React.ReactNode;
  accentColor?: 'brand' | 'emerald' | 'amber' | 'cyan' | 'rose' | 'slate';
  className?: string;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  subtitle,
  badge,
  badgePositive,
  icon,
  accentColor = 'brand',
  className = '',
}) => {
  const accentStyles = {
    brand: 'border-l-2 border-l-brand-500 hover:border-brand-500/50 shadow-brand-500/5',
    emerald: 'border-l-2 border-l-emerald-500 hover:border-emerald-500/50 shadow-emerald-500/5',
    amber: 'border-l-2 border-l-amber-500 hover:border-amber-500/50 shadow-amber-500/5',
    cyan: 'border-l-2 border-l-terminal-400 hover:border-terminal-400/50 shadow-terminal-400/5',
    rose: 'border-l-2 border-l-rose-500 hover:border-rose-500/50 shadow-rose-500/5',
    slate: 'border-l-2 border-l-slate-600 hover:border-slate-500',
  };

  const iconAccentStyles = {
    brand: 'text-brand-600 bg-brand-50 border-brand-200 dark:text-brand-400 dark:bg-brand-500/10 dark:border-brand-500/20',
    emerald: 'text-emerald-600 bg-emerald-50 border-emerald-200 dark:text-emerald-400 dark:bg-emerald-500/10 dark:border-emerald-500/20',
    amber: 'text-amber-600 bg-amber-50 border-amber-200 dark:text-amber-400 dark:bg-amber-500/10 dark:border-amber-500/20',
    cyan: 'text-sky-600 bg-sky-50 border-sky-200 dark:text-terminal-400 dark:bg-terminal-500/10 dark:border-terminal-500/20',
    rose: 'text-rose-600 bg-rose-50 border-rose-200 dark:text-rose-400 dark:bg-rose-500/10 dark:border-rose-500/20',
    slate: 'text-slate-600 bg-slate-100 border-slate-200 dark:text-slate-400 dark:bg-slate-800/50 dark:border-slate-700/50',
  };

  return (
    <div
      className={`glass-panel rounded-xl p-4 sm:p-5 card-hover relative flex flex-col justify-between transition-all duration-200 ${accentStyles[accentColor]} ${className}`}
    >
      <div>
        {/* Header */}
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="text-[11px] font-semibold tracking-wider uppercase text-slate-500 dark:text-slate-400">
            {title}
          </span>
          {icon && (
            <div className={`p-1.5 rounded-lg border text-xs ${iconAccentStyles[accentColor]}`}>
              {icon}
            </div>
          )}
        </div>

        {/* Value & Badge */}
        <div className="flex flex-wrap items-baseline gap-2 mt-1">
          <div className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white font-mono tabular-nums leading-none break-all">
            {value}
          </div>
          {badge && (
            <span
              className={`text-[11px] font-mono px-2 py-0.5 rounded-md font-semibold inline-flex items-center whitespace-nowrap ${
                badgePositive
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                  : 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30'
              }`}
            >
              {badge}
            </span>
          )}
        </div>
      </div>

      {/* Subtitle / Context Note */}
      {subtitle && (
        <p className="mt-3 text-xs text-slate-600 dark:text-slate-300/80 font-normal leading-relaxed break-words border-t border-slate-200 dark:border-slate-800/80 pt-2">
          {subtitle}
        </p>
      )}
    </div>
  );
};

