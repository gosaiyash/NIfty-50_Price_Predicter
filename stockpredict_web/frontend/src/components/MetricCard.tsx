import React from 'react';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  badge?: string;
  badgePositive?: boolean;
  icon?: React.ReactNode;
  accentColor?: 'brand' | 'emerald' | 'amber' | 'cyan' | 'slate';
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
  const accentGlows = {
    brand: 'hover:border-brand-500/40',
    emerald: 'hover:border-emerald-500/40',
    amber: 'hover:border-amber-500/40',
    cyan: 'hover:border-cyan-500/40',
    slate: 'hover:border-slate-600',
  };

  return (
    <div
      className={`glass-panel rounded-xl p-5 card-hover relative overflow-hidden transition-all duration-300 ${accentGlows[accentColor]} ${className}`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          {title}
        </span>
        {icon && <div className="text-slate-400">{icon}</div>}
      </div>

      <div className="flex items-baseline gap-2">
        <div className="text-2xl font-bold tracking-tight text-white font-mono">
          {value}
        </div>
        {badge && (
          <span
            className={`text-xs px-2 py-0.5 rounded font-medium ${
              badgePositive
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
            }`}
          >
            {badge}
          </span>
        )}
      </div>

      {subtitle && (
        <p className="mt-2 text-xs text-slate-400 truncate">
          {subtitle}
        </p>
      )}
    </div>
  );
};
