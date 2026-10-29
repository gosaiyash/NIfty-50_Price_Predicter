import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowDownRight, ArrowRight, ArrowUpRight, RefreshCw } from 'lucide-react';
import { api } from '../api/client';
import { DashboardSummary, MarketCandle } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { CandlestickAreaChart } from '../components/CandlestickAreaChart';

const price = (value: number | null | undefined) => value == null
  ? '—'
  : `₹${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const timeLabel = (value: string) => value.replace('T', ' ').slice(0, 16);

export const DashboardPage: React.FC = () => {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [candles, setCandles] = useState<MarketCandle[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastRefreshed, setLastRefreshed] = useState('');
  const [showModelRegistry, setShowModelRegistry] = useState(false);
  const [showLatestPredictionDetails, setShowLatestPredictionDetails] = useState(false);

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
      setLastRefreshed(new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date()));
    } catch (err: any) {
      setError(err.message || 'Could not load the Overview.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const refreshTimer = setInterval(() => loadData(), 60000);
    return () => clearInterval(refreshTimer);
  }, [loadData]);

  useEffect(() => {
    api.getSettings().then((settings) => {
      setShowModelRegistry(settings.show_model_registry ?? false);
      setShowLatestPredictionDetails(settings.show_latest_prediction_details ?? false);
    }).catch(() => {
      setShowModelRegistry(false);
      setShowLatestPredictionDetails(false);
    });
  }, []);

  if (loading) {
    return <div className="glass-panel flex min-h-[42vh] flex-col items-center justify-center rounded-xl border border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
      <RefreshCw className="mb-3 h-6 w-6 animate-spin text-brand-500" />
      <p className="text-sm font-medium">Loading market overview…</p>
    </div>;
  }

  const latestPred = summary?.recent_predictions?.[0];
  const change = summary?.nifty_1m_change;
  const changePct = summary?.nifty_1m_change_pct;
  const isPositiveChange = (change ?? 0) >= 0;
  const connected = summary?.market_status === 'CONNECTED';

  return (
    <div className="space-y-5">
      <section className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3.5 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <span className={`h-2.5 w-2.5 rounded-full ${connected ? 'bg-emerald-500' : 'bg-rose-500'}`} />
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">{connected ? 'Market data connected' : 'Market data unavailable'}</p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{connected ? 'NIFTY 50 market feed is responding.' : 'The latest market feed could not be reached.'}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {lastRefreshed && <span className="hidden text-xs text-slate-500 sm:inline">Updated {lastRefreshed} IST</span>}
          <button type="button" onClick={() => loadData(true)} disabled={refreshing} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />{refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </section>

      {error && <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"><AlertCircle className="h-4 w-4 shrink-0" />{error}</div>}

      <section className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className="glass-panel rounded-xl border border-slate-200 p-5 dark:border-slate-800">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">NIFTY 50 · Current close</p>
          <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums text-slate-900 dark:text-white">{price(summary?.latest_nifty_close)}</p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Latest available index price</p>
        </div>
        <div className="glass-panel rounded-xl border border-slate-200 p-5 dark:border-slate-800">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">1-minute change</p>
          <div className="mt-3 flex items-baseline gap-2">
            <p className={`text-3xl font-semibold tracking-tight tabular-nums ${isPositiveChange ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>{change == null ? '—' : `${isPositiveChange ? '+' : ''}${change.toFixed(2)}`}</p>
            {change != null && (isPositiveChange ? <ArrowUpRight className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> : <ArrowDownRight className="h-4 w-4 text-rose-600 dark:text-rose-400" />)}
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{changePct == null ? 'Percentage change unavailable' : `${isPositiveChange ? '+' : ''}${changePct.toFixed(3)}% from previous candle`}</p>
        </div>
        <div className="glass-panel rounded-xl border border-slate-200 p-5 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Latest estimate</p>
            {latestPred && <StatusBadge status={latestPred.status} />}
          </div>
          <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums text-slate-900 dark:text-white">{price(latestPred?.predicted_price)}</p>
          <p className="mt-2 truncate text-xs text-slate-500 dark:text-slate-400">{latestPred ? `Model: ${latestPred.model_id}` : 'No prediction recorded yet'}</p>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="glass-panel flex items-center justify-between gap-4 rounded-xl border border-slate-200 px-5 py-4 dark:border-slate-800">
          <div><p className="text-xs font-medium text-slate-500 dark:text-slate-400">Evaluated predictions</p><p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">{summary?.evaluation.evaluated_predictions ?? 0}</p></div>
          <div className="text-right"><p className="text-xs text-slate-500 dark:text-slate-400">Total recorded</p><p className="mt-1 text-sm font-medium tabular-nums text-slate-700 dark:text-slate-200">{summary?.evaluation.total_predictions ?? 0}</p></div>
        </div>
        <div className="glass-panel flex items-center justify-between gap-4 rounded-xl border border-slate-200 px-5 py-4 dark:border-slate-800">
          <div><p className="text-xs font-medium text-slate-500 dark:text-slate-400">Directional accuracy</p><p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">{summary?.evaluation.live_direction_accuracy != null ? `${summary.evaluation.live_direction_accuracy.toFixed(1)}%` : '—'}</p></div>
          <div className="text-right"><p className="text-xs text-slate-500 dark:text-slate-400">Correct calls</p><p className="mt-1 text-sm font-medium tabular-nums text-slate-700 dark:text-slate-200">{summary?.evaluation.correct_direction_predictions ?? 0}</p></div>
        </div>
      </section>

      <CandlestickAreaChart candles={candles} height={340} />

      {(showLatestPredictionDetails || showModelRegistry) && (
        <section className={`grid grid-cols-1 gap-4 ${showLatestPredictionDetails && showModelRegistry ? 'xl:grid-cols-2' : ''}`}>
          {showLatestPredictionDetails && (
            <div className="glass-panel rounded-xl border border-slate-200 p-5 dark:border-slate-800">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
                <div><h3 className="text-sm font-semibold text-slate-900 dark:text-white">Latest prediction details</h3><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Timing and realized outcome</p></div>
                {latestPred && <StatusBadge status={latestPred.status} />}
              </div>
              {latestPred ? <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-4">
                <div><dt className="text-xs text-slate-500">Prediction time</dt><dd className="mt-1 text-sm text-slate-800 dark:text-slate-200">{timeLabel(latestPred.prediction_time)}</dd></div>
                <div><dt className="text-xs text-slate-500">Target time</dt><dd className="mt-1 text-sm text-slate-800 dark:text-slate-200">{timeLabel(latestPred.target_time)}</dd></div>
                <div><dt className="text-xs text-slate-500">Predicted price</dt><dd className="mt-1 text-sm font-medium text-slate-900 dark:text-white">{price(latestPred.predicted_price)}</dd></div>
                <div><dt className="text-xs text-slate-500">Actual price</dt><dd className="mt-1 text-sm font-medium text-slate-900 dark:text-white">{price(latestPred.actual_price)}</dd></div>
                <div><dt className="text-xs text-slate-500">Price error</dt><dd className="mt-1 text-sm text-slate-800 dark:text-slate-200">{latestPred.price_error_pct != null ? `${latestPred.price_error_pct.toFixed(2)}%` : '—'}</dd></div>
                <div><dt className="text-xs text-slate-500">Direction</dt><dd className="mt-1 text-sm text-slate-800 dark:text-slate-200">{latestPred.direction_correct == null ? 'Pending' : latestPred.direction_correct ? 'Correct' : 'Incorrect'}</dd></div>
              </dl> : <p className="py-8 text-sm text-slate-500">No predictions recorded yet.</p>}
            </div>
          )}
          {showModelRegistry && (
            <div className="glass-panel rounded-xl border border-slate-200 p-5 dark:border-slate-800">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
                <div><h3 className="text-sm font-semibold text-slate-900 dark:text-white">Available models</h3><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Models enabled for live predictions</p></div>
                <span className="text-xs tabular-nums text-slate-500">{summary?.available_models.length || 0}</span>
              </div>
              <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {summary?.available_models.map((model) => <div key={model.model_id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0"><p className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">{model.model_name || model.name}</p><p className="mt-1 text-xs text-slate-500">{model.intervals.join(', ')} intervals · {model.input_windows.join(', ')} min input</p></div>
                  <span className={`shrink-0 text-xs font-medium ${model.active ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500'}`}>{model.active ? 'Available' : 'Inactive'}</span>
                </div>)}
              </div>
            </div>
          )}
        </section>
      )}

      <section className="glass-panel overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div><h3 className="text-sm font-semibold text-slate-900 dark:text-white">Recent predictions</h3><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">The latest forecasts and their outcomes</p></div>
          <Link to="/history" className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:text-brand-600 dark:text-brand-300 dark:hover:text-brand-200">View history <ArrowRight className="h-3.5 w-3.5" /></Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:bg-slate-900/70 dark:text-slate-400"><tr><th className="px-4 py-3">Time</th><th className="px-4 py-3">Model</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Forecast</th><th className="px-4 py-3 text-right">Actual</th><th className="px-4 py-3 text-right">Error</th></tr></thead>
            <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-slate-800/80 dark:text-slate-300">
              {summary?.recent_predictions?.length ? summary.recent_predictions.slice(0, 8).map((row) => <tr key={row.prediction_id} className="transition hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{timeLabel(row.prediction_time)}</td>
                <td className="px-4 py-3 text-xs font-medium text-slate-800 dark:text-slate-200">{row.model_id}</td>
                <td className="px-4 py-3"><StatusBadge status={row.status} /></td>
                <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100">{price(row.predicted_price)}</td>
                <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-emerald-700 dark:text-emerald-400">{price(row.actual_price)}</td>
                <td className="px-4 py-3 text-right text-xs tabular-nums text-slate-500">{row.price_error_pct != null ? `${row.price_error_pct.toFixed(2)}%` : '—'}</td>
              </tr>) : <tr><td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-500">No predictions recorded yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
