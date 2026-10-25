import React, { useState, useEffect, useCallback } from 'react';
import {
  TrendingUp,
  Activity,
  Layers,
  CheckCircle,
  Clock,
  Sparkles,
  RefreshCw,
  AlertCircle,
  Database,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import { api } from '../api/client';
import { DashboardSummary, MarketCandle } from '../types';
import { MetricCard } from '../components/MetricCard';
import { StatusBadge } from '../components/StatusBadge';
import { CandlestickAreaChart } from '../components/CandlestickAreaChart';

export const DashboardPage: React.FC = () => {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [candles, setCandles] = useState<MarketCandle[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastRefreshed, setLastRefreshed] = useState<string>('');

  const loadData = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      setError(null);
      const [sumRes, candleRes] = await Promise.all([
        api.getDashboardSummary(),
        api.getMarketCandles('NIFTY50', '1m', 60),
      ]);
      setSummary(sumRes);
      setCandles(candleRes.candles || []);
      setLastRefreshed(new Date().toLocaleTimeString());
    } catch (err: any) {
      setError(err.message || 'Failed to fetch dashboard data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    // Auto-refresh every 60 seconds
    const interval = setInterval(() => {
      loadData();
    }, 60000);
    return () => clearInterval(interval);
  }, [loadData]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-slate-400">
        <RefreshCw className="w-8 h-8 animate-spin text-brand-500 mb-3" />
        <p className="text-sm font-medium">Connecting to StockPredict backend services…</p>
        <p className="text-xs text-slate-400 mt-1">Reading SQLite repositories and market stream</p>
      </div>
    );
  }

  const latestPred = summary?.recent_predictions?.[0];
  const priceChange = summary?.nifty_1m_change;
  const priceChangePct = summary?.nifty_1m_change_pct;
  const isPositiveChange = (priceChange || 0) >= 0;

  return (
    <div className="space-y-6">
      {/* Top Banner Status */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl glass-panel border border-slate-800 shadow-md">
        <div className="flex items-center gap-3">
          <span className="w-2.5 h-2.5 rounded-full bg-brand-400 animate-pulse glow-emerald" />
          <div>
            <span className="text-sm font-semibold text-white tracking-tight">
              Backend Connected • Live Quant Telemetry Active
            </span>
            <p className="text-xs text-slate-400">
              {summary?.market_status === 'CONNECTED'
                ? 'Streaming real yfinance 1-minute NIFTY 50 prices. No fabricated data.'
                : summary?.market_status}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-400 font-mono">
          {lastRefreshed && <span className="hidden sm:inline">Updated: {lastRefreshed}</span>}
          <button
            onClick={() => loadData(true)}
            disabled={refreshing}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-obsidian-850 hover:bg-obsidian-800 text-slate-200 border border-slate-700/80 transition shadow-sm"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-brand-400' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-800/60 text-rose-300 text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3.5">
        <MetricCard
          title="NIFTY 50"
          value={
            summary?.latest_nifty_close != null
              ? `₹${summary.latest_nifty_close.toLocaleString(undefined, { minimumFractionDigits: 2 })}`
              : '—'
          }
          subtitle="Real spot close price"
          icon={<TrendingUp className="w-4 h-4 text-brand-400" />}
          accentColor="brand"
        />

        <MetricCard
          title="Latest 1m Change"
          value={
            priceChange != null
              ? `${isPositiveChange ? '+' : ''}${priceChange.toFixed(2)}`
              : '—'
          }
          badge={priceChangePct != null ? `${isPositiveChange ? '+' : ''}${priceChangePct.toFixed(3)}%` : undefined}
          badgePositive={isPositiveChange}
          subtitle="Compared to previous 1m candle"
          icon={
            isPositiveChange ? (
              <ArrowUpRight className="w-4 h-4 text-brand-400" />
            ) : (
              <ArrowDownRight className="w-4 h-4 text-rose-400" />
            )
          }
          accentColor={isPositiveChange ? 'emerald' : 'rose'}
        />

        <MetricCard
          title="Latest Prediction"
          value={
            latestPred?.predicted_price != null
              ? `₹${latestPred.predicted_price.toLocaleString(undefined, { minimumFractionDigits: 2 })}`
              : '—'
          }
          badge={latestPred?.status}
          badgePositive={latestPred?.status === 'EVALUATED'}
          subtitle={latestPred ? `Model: ${latestPred.model_id}` : 'No prediction recorded'}
          icon={<Sparkles className="w-4 h-4 text-terminal-400" />}
          accentColor="cyan"
        />

        <MetricCard
          title="Evaluated Predictions"
          value={summary?.evaluation.evaluated_predictions ?? 0}
          subtitle={`Total logged: ${summary?.evaluation.total_predictions ?? 0} predictions`}
          icon={<CheckCircle className="w-4 h-4 text-brand-400" />}
          accentColor="emerald"
        />

        <MetricCard
          title="Live Direction Accuracy"
          value={
            summary?.evaluation.live_direction_accuracy != null
              ? `${summary.evaluation.live_direction_accuracy.toFixed(1)}%`
              : '—'
          }
          subtitle={`${summary?.evaluation.correct_direction_predictions ?? 0} correct directional calls`}
          icon={<Activity className="w-4 h-4 text-amber-400" />}
          accentColor="amber"
        />
      </div>

      {/* Main Interactive Candlestick Area Chart */}
      <CandlestickAreaChart candles={candles} height={340} />

      {/* Two Detailed Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Latest Prediction Details */}
        <div className="glass-panel rounded-xl p-5 border border-slate-800 shadow-md">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-brand-400" />
              Latest Prediction Details
            </h3>
            {latestPred && <StatusBadge status={latestPred.status} />}
          </div>

          {latestPred ? (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-obsidian-900/70 border border-slate-800/80 font-mono">
                <div>
                  <span className="text-slate-400 block">Prediction ID</span>
                  <span className="text-white font-medium">{latestPred.prediction_id}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Active Model</span>
                  <span className="text-terminal-300 font-medium">{latestPred.model_id}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Target Predicted Price</span>
                  <span className="text-terminal-400 font-bold text-sm">
                    {latestPred.predicted_price != null
                      ? `₹${latestPred.predicted_price.toLocaleString(undefined, { minimumFractionDigits: 2 })}`
                      : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Actual Realized Price</span>
                  <span className="text-brand-400 font-bold text-sm">
                    {latestPred.actual_price != null
                      ? `₹${latestPred.actual_price.toLocaleString(undefined, { minimumFractionDigits: 2 })}`
                      : 'Pending target time'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-slate-300 font-mono text-[11px]">
                <div>
                  <span className="text-slate-400">Prediction Time: </span>
                  {latestPred.prediction_time.replace('T', ' ').substring(0, 19)}
                </div>
                <div>
                  <span className="text-slate-400">Target Time: </span>
                  {latestPred.target_time.replace('T', ' ').substring(0, 19)}
                </div>
                <div>
                  <span className="text-slate-400">Price Error: </span>
                  {latestPred.price_error != null
                    ? `₹${latestPred.price_error.toFixed(2)} (${latestPred.price_error_pct?.toFixed(3)}%)`
                    : '—'}
                </div>
                <div>
                  <span className="text-slate-400">Direction Correct: </span>
                  {latestPred.direction_correct != null
                    ? latestPred.direction_correct
                      ? 'YES (Correct)'
                      : 'NO (Wrong)'
                    : '—'}
                </div>
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-slate-400 text-xs">
              No live predictions recorded yet. Create one from the Prediction tab.
            </div>
          )}
        </div>

        {/* Model Capabilities */}
        <div className="glass-panel rounded-xl p-5 border border-slate-800 shadow-md">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-terminal-400" />
              Live Model Registry Status
            </h3>
            <span className="text-xs font-mono text-slate-400">
              {summary?.available_models.length || 0} Registered
            </span>
          </div>

          <div className="space-y-3">
            {summary?.available_models.map((model) => (
              <div
                key={model.model_id}
                className="p-3 rounded-lg bg-obsidian-900/70 border border-slate-800 flex items-center justify-between"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-white">{model.model_name || model.name}</span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded font-mono font-medium ${
                        model.active
                          ? 'bg-brand-500/10 text-brand-400 border border-brand-500/20'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {model.active ? 'ACTIVE IN LIVE' : 'INACTIVE'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1 font-mono">
                    Interval: {model.intervals.join(', ')} • Window: {model.input_windows.join(', ')}m • Horizon:{' '}
                    {model.horizons.join(', ')}m
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs text-brand-400 font-mono font-medium">Artifact Ready</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Predictions Table */}
      <div className="glass-panel rounded-xl p-5 border border-slate-800">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-emerald-400" />
              Recent Predictions Ledger
            </h3>
            <p className="text-xs text-slate-400">Latest predictions stored in local SQLite database</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-900/80 text-slate-400 uppercase tracking-wider text-[11px] border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Time</th>
                <th className="py-3 px-4">Model</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Predicted</th>
                <th className="py-3 px-4 text-right">Actual</th>
                <th className="py-3 px-4 text-right">Error %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {summary?.recent_predictions && summary.recent_predictions.length > 0 ? (
                summary.recent_predictions.slice(0, 10).map((row) => (
                  <tr key={row.prediction_id} className="hover:bg-slate-800/40 transition">
                    <td className="py-2.5 px-4 text-slate-400">
                      {row.prediction_time.replace('T', ' ').substring(0, 19)}
                    </td>
                    <td className="py-2.5 px-4 text-white font-medium">{row.model_id}</td>
                    <td className="py-2.5 px-4">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="py-2.5 px-4 text-right text-cyan-400 font-semibold">
                      {row.predicted_price != null
                        ? `₹${row.predicted_price.toLocaleString(undefined, { minimumFractionDigits: 2 })}`
                        : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right text-emerald-400 font-semibold">
                      {row.actual_price != null
                        ? `₹${row.actual_price.toLocaleString(undefined, { minimumFractionDigits: 2 })}`
                        : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right text-slate-400">
                      {row.price_error_pct != null ? `${row.price_error_pct.toFixed(3)}%` : '—'}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400 font-sans text-xs">
                    No predictions recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
