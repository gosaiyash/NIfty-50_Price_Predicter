import React from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { MarketCandle } from '../types';

interface ChartProps {
  candles: MarketCandle[];
  symbol?: string;
  interval?: string;
  height?: number;
}

export const CandlestickAreaChart: React.FC<ChartProps> = ({
  candles,
  symbol = 'NIFTY 50',
  interval = '1-minute',
  height = 320,
}) => {
  if (!candles || candles.length === 0) {
    return (
      <div
        className="glass-panel rounded-xl flex flex-col items-center justify-center text-slate-400 p-8 border border-slate-800"
        style={{ height }}
      >
        <p className="text-sm font-medium">No market data loaded yet.</p>
        <p className="text-xs text-slate-400 mt-1">Real candles will appear once fetched from backend.</p>
      </div>
    );
  }

  const prices = candles.map((c) => c.close);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const padding = (maxPrice - minPrice) * 0.1 || 1.0;

  const formattedData = candles.map((c) => {
    const timeStr = c.datetime.includes('T')
      ? c.datetime.split('T')[1].substring(0, 8)
      : c.datetime.includes(' ')
      ? c.datetime.split(' ')[1].substring(0, 8)
      : c.datetime;

    return {
      ...c,
      timeDisplay: timeStr,
      price: c.close,
    };
  });

  const isDark = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  const gridStroke = isDark ? '#162032' : '#e2e8f0';
  const axisStroke = isDark ? '#1e293b' : '#cbd5e1';

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload as MarketCandle & { timeDisplay: string };
      return (
        <div className="bg-white dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700/80 p-3 rounded-lg shadow-xl text-xs backdrop-blur-md">
          <p className="text-slate-500 dark:text-slate-400 font-mono mb-1">{data.datetime}</p>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono">
            <div>
              <span className="text-slate-500 dark:text-slate-400">Open: </span>
              <span className="text-slate-900 dark:text-white font-semibold">₹{data.open.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">High: </span>
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">₹{data.high.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">Low: </span>
              <span className="text-rose-600 dark:text-rose-400 font-semibold">₹{data.low.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">Close: </span>
              <span className="text-sky-600 dark:text-cyan-400 font-bold">₹{data.close.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
            </div>
          </div>
          {data.volume != null && (
            <p className="text-slate-500 dark:text-slate-400 font-mono mt-1 pt-1 border-t border-slate-200 dark:border-slate-800">
              Volume: {data.volume.toLocaleString()}
            </p>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="glass-panel rounded-xl p-4 sm:p-5 relative">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <span>{symbol}</span>
            <span className="text-xs px-2 py-0.5 rounded bg-brand-50 text-brand-700 border border-brand-200 dark:bg-brand-500/10 dark:text-brand-300 dark:border-brand-500/20 font-mono font-medium">
              {interval}
            </span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">Live candlestick trajectory (Real market stream)</p>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="text-slate-500 dark:text-slate-400">Range:</span>
          <span className="text-slate-800 dark:text-slate-200 tabular-nums font-semibold">
            ₹{minPrice.toLocaleString(undefined, { minimumFractionDigits: 2 })} – ₹{maxPrice.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </span>
        </div>
      </div>

      <div style={{ width: '100%', height }}>
        <ResponsiveContainer>
          <AreaChart data={formattedData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
            <defs>
              <linearGradient id="priceGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
            <XAxis
              dataKey="timeDisplay"
              stroke="#64748b"
              fontSize={11}
              tickLine={false}
              axisLine={{ stroke: axisStroke }}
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
            <Area
              type="monotone"
              dataKey="price"
              stroke="#10b981"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#priceGradient)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
