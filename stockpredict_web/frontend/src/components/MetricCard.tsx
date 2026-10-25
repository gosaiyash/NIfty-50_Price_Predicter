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
    brand: 'text-brand-400 bg-brand-500/10 border-brand-500/20',
    emerald: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    amber: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    cyan: 'text-terminal-400 bg-terminal-500/10 border-terminal-500/20',
    rose: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
    slate: 'text-slate-400 bg-slate-800/50 border-slate-700/50',
  };

  return (
    <div
      className={`glass-panel rounded-xl p-4 sm:p-5 card-hover relative flex flex-col justify-between transition-all duration-200 ${accentStyles[accentColor]} ${className}`}
    >
      <div>
        {/* Header */}
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="text-[11px] font-semibold tracking-wider uppercase text-slate-400">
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
          <div className="text-xl sm:text-2xl font-bold tracking-tight text-white font-mono tabular-nums leading-none break-all">
            {value}
          </div>
          {badge && (
            <span
              className={`text-[11px] font-mono px-2 py-0.5 rounded-md font-semibold inline-flex items-center whitespace-nowrap ${
                badgePositive
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
              }`}
            >
              {badge}
            </span>
          )}
        </div>
      </div>

      {/* Subtitle / Context Note */}
      {subtitle && (
        <p className="mt-3 text-xs text-slate-300/80 font-normal leading-relaxed break-words border-t border-slate-800/80 pt-2">
          {subtitle}
        </p>
      )}
    </div>
  );
};

