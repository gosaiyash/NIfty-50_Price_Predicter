import React from 'react';

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className = '' }) => {
  const norm = (status || '').toUpperCase();

  let style = 'bg-slate-800/80 text-slate-300 border-slate-700/60';
  let dotColor = 'bg-slate-400';

  if (norm === 'EVALUATED' || norm === 'ACTIVE' || norm === 'SUCCESS' || norm === 'CORRECT' || norm === 'READY') {
    style = 'bg-emerald-950/60 text-emerald-300 border-emerald-800/50';
    dotColor = 'bg-emerald-400 animate-pulse';
  } else if (norm === 'PENDING') {
    style = 'bg-amber-950/60 text-amber-300 border-amber-800/50';
    dotColor = 'bg-amber-400 animate-pulse';
  } else if (norm.includes('CLOSED') || norm === 'MARKET CLOSED') {
    style = 'bg-amber-950/40 text-amber-300 border-amber-800/40';
    dotColor = 'bg-amber-400';
  } else if (norm === 'FAILED' || norm === 'WRONG' || norm === 'ERROR') {
    style = 'bg-rose-950/60 text-rose-300 border-rose-800/50';
    dotColor = 'bg-rose-400';
  } else if (norm === 'TARGET_UNAVAILABLE' || norm === 'WAITING') {
    style = 'bg-terminal-950/60 text-terminal-300 border-terminal-800/50';
    dotColor = 'bg-terminal-400';
  } else if (norm === 'INACTIVE') {
    style = 'bg-slate-900 text-slate-400 border-slate-800';
    dotColor = 'bg-slate-500';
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
