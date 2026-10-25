import React, { useState, useEffect } from 'react';
import {
  BarChart2,
  TrendingUp,
  Clock,
  Globe,
  RefreshCw,
  AlertCircle,
  Building,
  Calendar,
  CheckCircle,
  Activity,
} from 'lucide-react';
import { api } from '../api/client';
import { CandlestickAreaChart } from '../components/CandlestickAreaChart';
import { MetricCard } from '../components/MetricCard';

export const MarketInfoPage: React.FC = () => {
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await api.getNiftyMarketInfo();
      setData(res);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch market data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(() => loadData(), 30000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-slate-400">
        <RefreshCw className="w-8 h-8 animate-spin text-brand-500 mb-3" />
        <p className="text-sm font-medium">Fetching NIFTY 50 market overview…</p>
      </div>
    );
  }

  const isPositive = (data?.window_change || 0) >= 0;

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between p-4 rounded-xl glass-panel border border-slate-800 gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-600 to-brand-500 flex items-center justify-center text-white shadow-md">
            <BarChart2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <span>NIFTY 50 (NSE: ^NSEI)</span>
              <span
                className={`text-xs px-2 py-0.5 rounded-full font-mono ${
                  data?.is_market_open
                    ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                    : 'bg-slate-800 text-slate-400 border border-slate-700'
                }`}
              >
                {data?.is_market_open ? '● MARKET OPEN' : '○ MARKET CLOSED'}
              </span>
            </h2>
            <p className="text-xs text-slate-400">
              National Stock Exchange of India • Regular Hours: 09:15 - 15:30 IST
            </p>
          </div>
        </div>

        <button
          onClick={() => loadData(true)}
          disabled={refreshing}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-950/50 border border-rose-800/60 text-rose-300 text-sm flex items-center gap-2">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Current Close"
          value={data?.current_price != null ? `₹${data.current_price.toLocaleString(undefined, { minimumFractionDigits: 2 })}` : '—'}
          subtitle={`Latest candle at ${data?.candles?.[data?.candles?.length - 1]?.datetime || 'now'}`}
          accentColor="cyan"
        />

        <MetricCard
          title="1m Change"
          value={data?.change_1m != null ? `${data.change_1m >= 0 ? '+' : ''}${data.change_1m.toFixed(2)}` : '—'}
          badge={data?.change_1m_pct != null ? `${data.change_1m_pct >= 0 ? '+' : ''}${data.change_1m_pct.toFixed(3)}%` : undefined}
          badgePositive={(data?.change_1m || 0) >= 0}
          subtitle="Net change across 1 minute"
          accentColor={(data?.change_1m || 0) >= 0 ? 'emerald' : 'amber'}
        />

        <MetricCard
          title="Window High / Low"
          value={data?.window_high != null && data?.window_low != null ? `₹${data.window_high.toFixed(0)} / ₹${data.window_low.toFixed(0)}` : '—'}
          subtitle={`Spread: ₹${((data?.window_high || 0) - (data?.window_low || 0)).toFixed(2)}`}
          accentColor="brand"
        />

        <MetricCard
          title="Session Status"
          value={data?.is_market_open ? 'TRADING' : 'CLOSED'}
          badge={data?.current_time_ist?.split(' ')[1] || 'IST'}
          badgePositive={data?.is_market_open}
          subtitle="Mon–Fri 09:15 - 15:30 IST"
          accentColor="emerald"
        />
      </div>

      {/* Intraday Chart */}
      <CandlestickAreaChart candles={data?.candles || []} symbol="NIFTY 50 Intraday Window" height={360} />

      {/* Specifications Card */}
      <div className="glass-panel rounded-xl p-5 border border-slate-800">
        <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
          <Building className="w-4 h-4 text-brand-400" />
          Instrument Specification & Data Integrity
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs font-mono">
          <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800">
            <span className="text-slate-400 block mb-1">Index Name</span>
            <span className="text-white font-semibold">NIFTY 50</span>
          </div>
          <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800">
            <span className="text-slate-400 block mb-1">Exchange</span>
            <span className="text-white font-semibold">NSE (India)</span>
          </div>
          <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800">
            <span className="text-slate-400 block mb-1">Base Currency</span>
            <span className="text-white font-semibold">INR (₹)</span>
          </div>
          <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800">
            <span className="text-slate-400 block mb-1">Data Provider</span>
            <span className="text-emerald-400 font-semibold">yfinance (No Mock Data)</span>
          </div>
        </div>
      </div>
    </div>
  );
};
