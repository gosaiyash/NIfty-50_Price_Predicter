import React from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { HistoricalTestRow } from '../types';

interface ChartProps {
  rows: HistoricalTestRow[];
  taskType?: 'regression' | 'classification';
  height?: number;
}

export const ActualVsPredictedChart: React.FC<ChartProps> = ({
  rows,
  taskType = 'regression',
  height = 320,
}) => {
  if (!rows || rows.length === 0) {
    return (
      <div
        className="glass-panel rounded-xl flex flex-col items-center justify-center text-slate-400 p-8 border border-slate-800"
        style={{ height }}
      >
        <p className="text-sm font-medium">No historical test evaluation data available.</p>
        <p className="text-xs text-slate-400 mt-1">Run a historical backtest to compare actual and predicted trajectories.</p>
      </div>
    );
  }

  // Slice to max 300 points for smooth performance
  const dataSlice = rows.slice(-300).map((r) => {
    const timeStr = r.datetime.includes('T')
      ? r.datetime.split('T')[1].substring(0, 8)
      : r.datetime.includes(' ')
      ? r.datetime.split(' ')[1].substring(0, 8)
      : r.datetime;

    return {
      timeDisplay: timeStr,
      datetime: r.datetime,
      actual: r.actual_price,
      predicted: r.predicted_price,
      actualDir: r.actual_direction,
      predDir: r.predicted_direction,
      error: r.error,
      errorPct: r.error_pct,
    };
  });

  const validPrices = rows
    .flatMap((r) => [r.actual_price, r.predicted_price])
    .filter((v): v is number => v != null && !isNaN(v));

  const minPrice = validPrices.length ? Math.min(...validPrices) : 0;
  const maxPrice = validPrices.length ? Math.max(...validPrices) : 100;
  const padding = (maxPrice - minPrice) * 0.08 || 1.0;

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-obsidian-900/95 border border-slate-700/80 p-3 rounded-lg shadow-2xl text-xs backdrop-blur-md font-mono">
          <p className="text-slate-400 mb-1">{data.datetime}</p>
          <div className="space-y-1">
            <div className="flex justify-between gap-4">
              <span className="text-brand-400">Actual Target:</span>
              <span className="text-white font-bold">
                {data.actual != null ? `₹${data.actual.toLocaleString(undefined, { minimumFractionDigits: 2 })}` : '—'}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-terminal-400">Model Predicted:</span>
              <span className="text-white font-bold">
                {data.predicted != null ? `₹${data.predicted.toLocaleString(undefined, { minimumFractionDigits: 2 })}` : '—'}
              </span>
            </div>
            {data.error != null && (
              <div className="flex justify-between gap-4 pt-1 border-t border-slate-800 text-slate-400">
                <span>Error (Pct):</span>
                <span>
                  ₹{data.error.toFixed(2)} ({data.errorPct != null ? `${data.errorPct.toFixed(2)}%` : '—'})
                </span>
              </div>
            )}
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="glass-panel rounded-xl p-5 border border-slate-800/80 shadow-lg">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-white tracking-tight">
            Actual vs. Predicted Backtest Evaluation
          </h3>
          <p className="text-xs text-slate-400">
            {taskType === 'regression'
              ? 'Continuous price curve comparison across designated time window'
              : 'Directional classification predictions'}
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs font-mono">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-brand-400 ring-2 ring-brand-500/20" />
            <span className="text-slate-300 font-medium">Actual Target</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-terminal-400 ring-2 ring-terminal-500/20" />
            <span className="text-slate-300 font-medium">Predicted</span>
          </div>
        </div>
      </div>

      <div style={{ width: '100%', height }}>
        <ResponsiveContainer>
          <LineChart data={dataSlice} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#162032" vertical={false} />
            <XAxis
              dataKey="timeDisplay"
              stroke="#64748b"
              fontSize={11}
              tickLine={false}
              axisLine={{ stroke: '#1e293b' }}
              minTickGap={40}
            />
            <YAxis
              domain={[Math.floor(minPrice - padding), Math.ceil(maxPrice + padding)]}
              stroke="#64748b"
              fontSize={11}
              tickLine={false}
              axisLine={false}
              orientation="right"
              tickFormatter={(v) => `₹${v.toLocaleString()}`}
            />
            <Tooltip content={<CustomTooltip />} />
            <Line
              type="monotone"
              dataKey="actual"
              stroke="#10b981"
              strokeWidth={2}
              dot={false}
              name="Actual Target"
            />
            <Line
              type="monotone"
              dataKey="predicted"
              stroke="#0ea5e9"
              strokeWidth={2}
              dot={false}
              strokeDasharray="4 2"
              name="Predicted"
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
