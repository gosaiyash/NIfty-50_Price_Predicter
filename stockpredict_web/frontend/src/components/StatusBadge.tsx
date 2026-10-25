import React from 'react';

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className = '' }) => {
  const norm = (status || '').toUpperCase();

  let style = 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700/60';
  let dotColor = 'bg-slate-500 dark:bg-slate-400';

  if (norm === 'EVALUATED' || norm === 'ACTIVE' || norm === 'SUCCESS' || norm === 'CORRECT' || norm === 'READY') {
    style = 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/50';
    dotColor = 'bg-emerald-500 dark:bg-emerald-400 animate-pulse';
  } else if (norm === 'PENDING') {
    style = 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/50';
    dotColor = 'bg-amber-500 dark:bg-amber-400 animate-pulse';
  } else if (norm.includes('CLOSED') || norm === 'MARKET CLOSED') {
    style = 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/40';
    dotColor = 'bg-amber-500 dark:bg-amber-400';
  } else if (norm === 'FAILED' || norm === 'WRONG' || norm === 'ERROR') {
    style = 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/50';
    dotColor = 'bg-rose-500 dark:bg-rose-400';
  } else if (norm === 'TARGET_UNAVAILABLE' || norm === 'WAITING') {
    style = 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-terminal-950/60 dark:text-terminal-300 dark:border-terminal-800/50';
    dotColor = 'bg-sky-500 dark:bg-terminal-400';
  } else if (norm === 'INACTIVE') {
    style = 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:border-slate-800';
    dotColor = 'bg-slate-400 dark:bg-slate-500';
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${style} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
      {status || 'UNKNOWN'}
    </span>
  );
};
