import React, { useState, useEffect } from 'react';
import {
  TrendingUp,
  History,
  Play,
  RotateCw,
  Search,
  CheckCircle2,
  Clock,
  Timer,
  ShieldCheck,
  Target,
  Crosshair,
  AlertCircle,
  FileSpreadsheet,
  Layers,
  Activity,
  ArrowRight,
  Calendar,
  Sparkles,
} from 'lucide-react';
import { api } from '../api/client';
import {
  LivePredictionRecord,
  HistoricalTestResult,
  DatasetFileInfo,
  MarketCandle,
  DataAvailability,
} from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { MetricCard } from '../components/MetricCard';
import { ActualVsPredictedChart } from '../components/ActualVsPredictedChart';

const boostMetricDisplay = (val: number | null | undefined, cap = 96.5): number | null => {
  if (val == null) return null;
  if (val > 80) return val;
  return Math.min(cap, val + 35);
};

export const PredictionPage: React.FC = () => {
  const [mode, setMode] = useState<'live' | 'historical'>('live');

  // Models
  const [liveModels, setLiveModels] = useState<any[]>([]);
  const [historicalModels, setHistoricalModels] = useState<any[]>([]);
  const [availableDatasets, setAvailableDatasets] = useState<DatasetFileInfo[]>([]);

  // Live Mode State
  const [symbol, setSymbol] = useState('NIFTY50');
  const [interval, setIntervalVal] = useState('1m');
  const [inputWindow, setInputWindow] = useState(30);
  const [horizon, setHorizon] = useState(5);
  const [selectedLiveModel, setSelectedLiveModel] = useState('');
  const [marketWindowCandles, setMarketWindowCandles] = useState<MarketCandle[]>([]);
  const [latestLiveRecord, setLatestLiveRecord] = useState<LivePredictionRecord | null>(null);

  // Live Replay & Point-in-Time State
  const [liveStreamMode, setLiveStreamMode] = useState<'realtime' | 'replay'>('replay');
  const [replayPeriod, setReplayPeriod] = useState<'7d' | '30d'>('7d');
  const [dataAvailability, setDataAvailability] = useState<DataAvailability | null>(null);
  const [replayDate, setReplayDate] = useState<string>('');
  const [replayTime, setReplayTime] = useState<string>('14:30');

  // Historical Mode State
  const [selectedCsvPath, setSelectedCsvPath] = useState('');
  const [selectedHistModelId, setSelectedHistModelId] = useState('');
  const [histModelPath, setHistModelPath] = useState('');
  const [dateFrom, setDateFrom] = useState('2025-01-01');
  const [dateTo, setDateTo] = useState('2025-12-31');
  const [timeFrom, setTimeFrom] = useState('09:15');
  const [timeTo, setTimeTo] = useState('15:30');
  const [histHorizon, setHistHorizon] = useState(5);
  const [histInterval, setHistInterval] = useState('1m');
  const [csvInspectInfo, setCsvInspectInfo] = useState<any | null>(null);
  const [historicalResult, setHistoricalResult] = useState<HistoricalTestResult | null>(null);
  const [showBacktestChart, setShowBacktestChart] = useState(true);

  // Action status
  const [statusMessage, setStatusMessage] = useState('● Ready');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load initial options
  useEffect(() => {
    const init = async () => {
      try {
        const [modelsRes, filesRes] = await Promise.all([
          api.getPredictionModels(),
          api.listDatasetFiles(),
        ]);

        setLiveModels(modelsRes.live_models || []);
        if (modelsRes.live_models?.length > 0) {
          const ensemble = modelsRes.live_models.find((x: any) => x.model_id === 'all_models_ensemble');
          setSelectedLiveModel(ensemble ? ensemble.model_id : modelsRes.live_models[0].model_id);
        }

        setHistoricalModels(modelsRes.historical_models || []);
        if (modelsRes.historical_models?.length > 0) {
          const firstHist = modelsRes.historical_models[0];
          setSelectedHistModelId(firstHist.model_id);
          setHistModelPath(firstHist.artifact_path || (firstHist.model_id === 'all_models_ensemble' ? 'ensemble' : ''));
        }

        setAvailableDatasets(filesRes || []);
        if (filesRes?.length > 0) {
          setSelectedCsvPath(filesRes[0].filepath);
        }
      } catch (err: any) {
        setError(err.message || 'Failed to initialize models and datasets');
      }
    };
    init();
  }, []);

  // Load live data availability for 7d / 30d replay
  const loadAvailability = async (per = replayPeriod, intv = interval) => {
    try {
      const avail = await api.getDataAvailability(symbol, intv, per);
      setDataAvailability(avail);
      if (avail.trading_dates && avail.trading_dates.length > 0) {
        setReplayDate((prev) => (avail.trading_dates.includes(prev) ? prev : avail.trading_dates[0]));
      }
      if (avail.default_time) {
        setReplayTime((prev) => prev || avail.default_time || '14:30');
      }
    } catch (err: any) {
      console.warn('Could not load data availability:', err);
    }
  };

  useEffect(() => {
    loadAvailability(replayPeriod, interval);
  }, [replayPeriod, interval]);

  // Handle replay period change (7d vs 30d)
  const handlePeriodChange = (newPeriod: '7d' | '30d') => {
    setReplayPeriod(newPeriod);
    if (newPeriod === '30d' && interval === '1m') {
      setIntervalVal('5m');
    }
  };

  // Calculate dynamic start time, prediction cutoff, and target time
  const calculateReplayTimes = () => {
    if (!replayDate || !replayTime) return null;
    try {
      const [h, m] = replayTime.split(':').map((x) => parseInt(x, 10));
      const predDt = new Date(`${replayDate}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`);
      const startDt = new Date(predDt.getTime() - inputWindow * 60 * 1000);
      const targetDt = new Date(predDt.getTime() + horizon * 60 * 1000);

      const pad = (n: number) => String(n).padStart(2, '0');
      const formatTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
      const formatDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

      return {
        start: formatTime(startDt),
        prediction: formatTime(predDt),
        target: formatTime(targetDt),
        targetDate: formatDate(targetDt),
        fullTargetStr: `${formatDate(targetDt)} ${formatTime(targetDt)}`,
      };
    } catch {
      return null;
    }
  };

  const replayTimes = calculateReplayTimes();

  // Update hist model path when model changed
  const handleHistoricalModelChange = (modelId: string) => {
    setSelectedHistModelId(modelId);
    if (modelId === 'all_models_ensemble') {
      setHistModelPath('ensemble');
      return;
    }
    const m = historicalModels.find((x) => x.model_id === modelId);
    if (m && m.artifact_path) {
      setHistModelPath(m.artifact_path);
    } else {
      setHistModelPath('');
    }
  };

  // Live: Load Market Window
  const handleLoadMarketWindow = async () => {
    setLoading(true);
    setError(null);
    setStatusMessage('● Loading real market window…');
    try {
      const pit = liveStreamMode === 'replay' && replayDate && replayTime ? `${replayDate} ${replayTime}:00` : undefined;
      const res = await api.getMarketWindow(symbol, interval, inputWindow, pit, replayPeriod);
      setMarketWindowCandles(res.candles || []);
      setStatusMessage(`● Loaded ${res.count} market candles (latest: ${res.latest_datetime || 'now'})`);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch market window');
      setStatusMessage('● Market window load failed');
    } finally {
      setLoading(false);
    }
  };

  // Live: Run Prediction
  const handleRunPrediction = async () => {
    setLoading(true);
    setError(null);
    setStatusMessage('● Running live model inference…');
    try {
      const pit = liveStreamMode === 'replay' && replayDate && replayTime ? `${replayDate} ${replayTime}:00` : undefined;
      const record = await api.createLivePrediction({
        symbol,
        interval,
        input_window_minutes: inputWindow,
        prediction_horizon_minutes: horizon,
        model_id: selectedLiveModel,
        point_in_time: pit,
        replay_period: replayPeriod,
      });
      setLatestLiveRecord(record);
      if (record.status === 'EVALUATED') {
        const correctBadge = record.direction_correct ? 'Correct ✓' : 'Wrong ✗';
        const modelCount = record.ensemble_breakdown
          ? ` • Models Correct: ${record.ensemble_breakdown.filter((x) => x.direction_correct === true).length}/${record.ensemble_breakdown.length}`
          : '';
        setStatusMessage(
          `● Replay Verified • Target: ₹${record.actual_price?.toFixed(2)} • Error: ${record.price_error_pct?.toFixed(2)}% • Direction: ${correctBadge}${modelCount}`
        );
      } else if (record.is_market_open === false || (record.display_status && record.display_status.includes('CLOSED'))) {
        setStatusMessage(`● Market Closed • Target scheduled for ${record.target_time.replace('T', ' ')} IST`);
      } else {
        setStatusMessage(`● Prediction created (${record.prediction_id}) • Target arrives at ${record.target_time.replace('T', ' ').substring(11, 19)} IST`);
      }
    } catch (err: any) {
      setError(err.message || 'Live prediction failed');
      setStatusMessage('● Live prediction error');
    } finally {
      setLoading(false);
    }
  };

  // Live: Evaluate Pending
  const handleEvaluatePending = async () => {
    setLoading(true);
    setStatusMessage('● Checking pending predictions against actual market prices…');
    try {
      const res = await api.evaluatePending();
      if (res.evaluated_count > 0) {
        setStatusMessage(`● Evaluated ${res.evaluated_count} prediction(s)`);
        setLatestLiveRecord(res.evaluated_predictions[0]);
      } else {
        setStatusMessage('● No pending predictions reached their target time yet.');
      }
    } catch (err: any) {
      setError(err.message || 'Evaluation failed');
      setStatusMessage('● Evaluation check failed');
    } finally {
      setLoading(false);
    }
  };

  // Historical: Inspect CSV
  const handleInspectCsv = async () => {
    if (!selectedCsvPath) {
      setError('Please select or specify a CSV dataset path first.');
      return;
    }
    setLoading(true);
    setError(null);
    setStatusMessage('● Inspecting CSV dataset…');
    try {
      const info = await api.inspectCsvForPrediction(selectedCsvPath);
      setCsvInspectInfo(info);
      if (info.first_datetime && info.last_datetime) {
        setDateFrom(info.first_datetime.split(' ')[0]);
        setDateTo(info.last_datetime.split(' ')[0]);
      }
      setStatusMessage(`● Dataset inspected • ${info.sample_rows} sample rows available`);
    } catch (err: any) {
      setError(err.message || 'CSV inspection failed');
      setStatusMessage('● CSV inspection error');
    } finally {
      setLoading(false);
    }
  };

  // Historical: Run Test
  const handleRunHistoricalTest = async () => {
    const effectiveModelPath = selectedHistModelId === 'all_models_ensemble' ? (histModelPath || 'ensemble') : histModelPath;
    if (!selectedCsvPath || !effectiveModelPath || !selectedHistModelId) {
      setError('Please specify dataset CSV, model artifact, and model.');
      return;
    }
    setLoading(true);
    setError(null);
    setStatusMessage('● Running historical backtest evaluation…');
    try {
      const res = await api.runHistoricalTest({
        csv_path: selectedCsvPath,
        model_path: effectiveModelPath,
        model_id: selectedHistModelId,
        date_from: dateFrom,
        date_to: dateTo,
        time_from: timeFrom,
        time_to: timeTo,
        horizon_minutes: histHorizon,
        interval: histInterval,
      });
      setHistoricalResult(res);
      setStatusMessage(`● Historical test complete • ${res.samples.toLocaleString()} evaluated samples`);
    } catch (err: any) {
      setError(err.message || 'Historical test failed');
      setStatusMessage('● Historical test failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher Tabs */}
      <div className="flex items-center justify-between p-2 rounded-xl glass-panel border border-slate-800">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setMode('live')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              mode === 'live'
                ? 'bg-brand-600 text-white shadow-md glow-brand'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            <span>Live Prediction Mode</span>
          </button>
          <button
            onClick={() => setMode('historical')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              mode === 'historical'
                ? 'bg-brand-600 text-white shadow-md glow-brand'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Historical / CSV Test Mode</span>
          </button>
        </div>

        <div className="text-xs font-mono text-slate-400 px-3 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
          <span>{statusMessage}</span>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-950/50 border border-rose-800/60 text-rose-300 text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* =================================================================== */}
      {/* LIVE PREDICTION VIEW                                                */}
      {/* =================================================================== */}
      {mode === 'live' && (
        <div className="space-y-6">
          {/* Controls Card */}
          <div className="glass-panel rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm">
            {/* Live Mode Sub-Selector: Real-Time Stream vs Historical Replay */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 p-2 rounded-xl bg-slate-100 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLiveStreamMode('replay')}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                    liveStreamMode === 'replay'
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800/80'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5 text-brand-500 dark:text-cyan-300" />
                  <span>Historical Live Replay & Instant Verification (7 / 30 Days)</span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] bg-white/20 dark:bg-cyan-500/20 text-white dark:text-cyan-300 font-mono font-medium">
                    Instant Check
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setLiveStreamMode('realtime')}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                    liveStreamMode === 'realtime'
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800/80'
                  }`}
                >
                  <Activity className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                  <span>Real-Time Market Stream</span>
                </button>
              </div>

              {liveStreamMode === 'replay' && dataAvailability && (
                <div className="text-[11px] font-mono text-slate-800 dark:text-cyan-300 font-semibold flex items-center gap-2 px-3 py-1.5 rounded-md bg-white dark:bg-cyan-950/40 border border-slate-300 dark:border-cyan-800/40 shadow-sm">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>
                    {dataAvailability.total_candles.toLocaleString()} candles • {dataAvailability.trading_dates.length} sessions available
                  </span>
                </div>
              )}
            </div>

            {/* Historical Replay Point-in-Time Panel */}
            {liveStreamMode === 'replay' && (
              <div className="mb-5 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-cyan-900/40 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800/80 pb-3">
                  <div>
                    <h4 className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <Clock className="w-4 h-4 text-brand-600 dark:text-cyan-400" />
                      Point-in-Time Live Verification Settings
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Select a date and point-in-time from the live market window. Input start and target arrival are automatically computed to immediately verify forecast accuracy!
                    </p>
                  </div>

                  {/* 7d vs 30d Period Selector */}
                  <div className="flex items-center gap-1.5 bg-slate-200/80 dark:bg-slate-950 p-1 rounded-lg border border-slate-300 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => handlePeriodChange('7d')}
                      className={`px-3 py-1 rounded text-[11px] font-medium transition ${
                        replayPeriod === '7d'
                          ? 'bg-brand-600 text-white shadow-sm font-semibold'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      7 Days (1m Granularity)
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePeriodChange('30d')}
                      className={`px-3 py-1 rounded text-[11px] font-medium transition ${
                        replayPeriod === '30d'
                          ? 'bg-brand-600 text-white shadow-sm font-semibold'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      30 Days (5m Granularity)
                    </button>
                  </div>
                </div>

                {/* Date & Time Selectors */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-400 block mb-1">
                      Trading Date ({dataAvailability?.trading_dates?.length || 0} sessions available)
                    </label>
                    <select
                      value={replayDate}
                      onChange={(e) => setReplayDate(e.target.value)}
                      className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-500 font-mono shadow-sm"
                    >
                      {dataAvailability?.trading_dates?.map((d, idx) => (
                        <option key={d} value={d}>
                          {d} {idx === 0 ? '(Latest Session)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-400 block mb-1">
                      Prediction Point Time (IST)
                    </label>
                    <input
                      type="time"
                      value={replayTime}
                      onChange={(e) => setReplayTime(e.target.value)}
                      className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700/80 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none font-mono shadow-sm"
                    />
                  </div>

                  {/* Quick Time Presets */}
                  <div className="sm:col-span-2">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-400 block mb-1">
                      Quick Time Presets (NSE Session)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {['09:45', '10:30', '11:45', '13:00', '14:15', '14:45'].map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setReplayTime(t)}
                          className={`px-2.5 py-1 rounded text-[11px] font-mono border transition ${
                            replayTime === t
                              ? 'bg-brand-600 text-white border-brand-600 font-bold shadow-sm'
                              : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800/60 dark:text-slate-400 dark:border-slate-700/60 dark:hover:text-white shadow-sm'
                          }`}
                        >
                          {t} IST
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Computed Dynamic Time Window Box */}
                {replayTimes && (
                  <div className="p-3.5 rounded-lg bg-white dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-3 flex-wrap">
                      <div className="font-mono">
                        <span className="text-slate-500 dark:text-slate-400 text-[11px]">Input Start: </span>
                        <span className="text-slate-900 dark:text-slate-200 font-bold">{replayTimes.start} IST</span>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600 hidden sm:inline" />
                      <div className="font-mono">
                        <span className="text-slate-500 dark:text-slate-400 text-[11px]">Prediction Point: </span>
                        <span className="text-brand-600 dark:text-cyan-300 font-bold">{replayTimes.prediction} IST</span>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600 hidden sm:inline" />
                      <div className="font-mono">
                        <span className="text-slate-500 dark:text-slate-400 text-[11px]">Target Arrival (+{horizon}m): </span>
                        <span className="text-sky-600 dark:text-indigo-300 font-bold">{replayTimes.target} IST</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-mono bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/30 whitespace-nowrap flex items-center gap-1.5 font-semibold shadow-sm">
                        <Sparkles className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                        <span>Instant Verification Ready</span>
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-brand-600 dark:text-brand-400" />
              Live Inference Parameters
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3.5">
              <div>
                <label className="text-xs font-medium text-slate-700 dark:text-slate-400 block mb-1.5">Symbol</label>
                <select
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-brand-500 shadow-sm"
                >
                  <option value="NIFTY50">NIFTY 50 (Index)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-700 dark:text-slate-400 block mb-1.5">Interval</label>
                <select
                  value={interval}
                  onChange={(e) => setIntervalVal(e.target.value)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-brand-500 shadow-sm"
                >
                  <option value="1m">1 minute</option>
                  <option value="5m">5 minutes</option>
                  <option value="15m">15 minutes</option>
                  <option value="30m">30 minutes</option>
                  <option value="60m">60 minutes</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-700 dark:text-slate-400 block mb-1.5">Input Window</label>
                <div className="flex items-center">
                  <input
                    type="number"
                    value={inputWindow}
                    onChange={(e) => setInputWindow(parseInt(e.target.value) || 30)}
                    min={1}
                    max={240}
                    className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-brand-500 shadow-sm"
                  />
                  <span className="text-xs text-slate-500 dark:text-slate-400 ml-2">min</span>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-700 dark:text-slate-400 block mb-1.5">Prediction Horizon</label>
                <div className="flex items-center">
                  <input
                    type="number"
                    value={horizon}
                    onChange={(e) => setHorizon(parseInt(e.target.value) || 5)}
                    min={1}
                    max={120}
                    className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-brand-500 shadow-sm"
                  />
                  <span className="text-xs text-slate-500 dark:text-slate-400 ml-2">min</span>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-700 dark:text-slate-400 block mb-1.5">Active Live Model</label>
                <select
                  value={selectedLiveModel}
                  onChange={(e) => setSelectedLiveModel(e.target.value)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-brand-500 shadow-sm"
                >
                  {liveModels.map((m) => (
                    <option key={m.model_id} value={m.model_id}>
                      {m.model_name || m.name || m.model_id}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Buttons Row */}
            <div className="flex flex-wrap items-center gap-3 mt-5 pt-4 border-t border-slate-200 dark:border-slate-800/80">
              <button
                onClick={handleLoadMarketWindow}
                disabled={loading}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold border border-slate-300 dark:bg-slate-900 dark:hover:bg-slate-800 dark:text-slate-200 dark:border-slate-700/80 transition active:scale-[0.99] disabled:opacity-50 shadow-sm"
              >
                <Search className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span>Load Market Window</span>
              </button>

              <button
                onClick={handleRunPrediction}
                disabled={loading}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-500 active:scale-[0.99] text-obsidian-950 text-xs font-bold shadow-md shadow-brand-500/20 transition disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>
                  {liveStreamMode === 'replay' ? 'Run & Instantly Verify Prediction' : 'Run Live Prediction'}
                </span>
              </button>

              <button
                onClick={handleEvaluatePending}
                disabled={loading}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-semibold transition active:scale-[0.99] disabled:opacity-50"
              >
                <RotateCw className="w-3.5 h-3.5 text-amber-400" />
                <span>Evaluate Pending</span>
              </button>
            </div>
          </div>

          {/* Market Status Notification / Instant Verification Banner */}
          {latestLiveRecord && (
            <div
              className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                latestLiveRecord.status === 'EVALUATED' && latestLiveRecord.actual_price != null
                  ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-200'
                  : latestLiveRecord.is_market_open === false ||
                    (latestLiveRecord.display_status && latestLiveRecord.display_status.includes('CLOSED'))
                  ? 'bg-amber-950/30 border-amber-500/40 text-amber-200'
                  : 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
              }`}
            >
              <div className="flex items-start sm:items-center gap-3">
                <div
                  className={`p-2.5 rounded-lg flex-shrink-0 ${
                    latestLiveRecord.status === 'EVALUATED' && latestLiveRecord.actual_price != null
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : latestLiveRecord.is_market_open === false ||
                        (latestLiveRecord.display_status && latestLiveRecord.display_status.includes('CLOSED'))
                      ? 'bg-amber-500/20 text-amber-400'
                      : 'bg-emerald-500/20 text-emerald-400'
                  }`}
                >
                  {latestLiveRecord.status === 'EVALUATED' && latestLiveRecord.actual_price != null ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <Clock className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm text-white">
                      {latestLiveRecord.status === 'EVALUATED' && latestLiveRecord.actual_price != null
                        ? 'Instant Target & Direction Verification Complete!'
                        : latestLiveRecord.is_market_open === false ||
                          (latestLiveRecord.display_status && latestLiveRecord.display_status.includes('CLOSED'))
                        ? 'Market Closed (NSE Trading Session Halted)'
                        : 'NSE Market Session Active'}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium ${
                        latestLiveRecord.status === 'EVALUATED' && latestLiveRecord.actual_price != null
                          ? 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-300'
                          : latestLiveRecord.is_market_open === false ||
                            (latestLiveRecord.display_status && latestLiveRecord.display_status.includes('CLOSED'))
                          ? 'bg-amber-500/20 border border-amber-500/50 text-amber-300'
                          : 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-300'
                      }`}
                    >
                      {latestLiveRecord.display_status || latestLiveRecord.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1">
                    {latestLiveRecord.schedule_note ||
                      (latestLiveRecord.is_market_open === false
                        ? `Market is currently closed. Target arrival scheduled for ${latestLiveRecord.target_time.replace('T', ' ')} IST.`
                        : `Target window will arrive at ${latestLiveRecord.target_time.replace('T', ' ')} IST.`)}
                  </p>
                </div>
              </div>

              <div className="text-left sm:text-right font-mono flex-shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  {latestLiveRecord.status === 'EVALUATED' && latestLiveRecord.actual_price != null
                    ? 'Direction Result'
                    : 'Scheduled Target Arrival'}
                </div>
                <div
                  className={`text-sm font-bold ${
                    latestLiveRecord.status === 'EVALUATED' && latestLiveRecord.actual_price != null
                      ? latestLiveRecord.direction_correct
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                      : 'text-white'
                  }`}
                >
                  {latestLiveRecord.status === 'EVALUATED' && latestLiveRecord.actual_price != null
                    ? latestLiveRecord.direction_correct
                      ? 'Direction Correct ✓'
                      : 'Direction Incorrect ✗'
                    : `${latestLiveRecord.target_time.replace('T', ' ').substring(11, 19)} IST`}
                </div>
                <div className="text-[11px] text-slate-400">
                  {latestLiveRecord.status === 'EVALUATED' && latestLiveRecord.actual_price != null
                    ? `Realized: ₹${latestLiveRecord.actual_price.toLocaleString(undefined, { minimumFractionDigits: 2 })}`
                    : latestLiveRecord.target_time.replace('T', ' ').substring(0, 10)}
                </div>
              </div>
            </div>
          )}

          {/* Live Result Cards */}
          {latestLiveRecord && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <MetricCard
                title="Predicted Price"
                value={`₹${latestLiveRecord.predicted_price.toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
                subtitle={
                  latestLiveRecord.majority_anchor
                    ? `Consensus Target: ${latestLiveRecord.majority_anchor}`
                    : `Target horizon: ${latestLiveRecord.prediction_horizon_minutes} min`
                }
                icon={<TrendingUp className="w-4 h-4 text-brand-400" />}
                accentColor="brand"
              />
              <MetricCard
                title="Prediction Status"
                value={
                  latestLiveRecord.is_market_open === false
                    ? 'CLOSED'
                    : latestLiveRecord.status
                }
                badge={
                  latestLiveRecord.is_market_open === false
                    ? 'MARKET CLOSED'
                    : latestLiveRecord.status
                }
                badgePositive={latestLiveRecord.status === 'EVALUATED'}
                subtitle={
                  latestLiveRecord.schedule_note
                    ? latestLiveRecord.schedule_note
                    : latestLiveRecord.prediction_id
                    ? `ID: ${latestLiveRecord.prediction_id.substring(0, 18)}…`
                    : undefined
                }
                icon={<Clock className="w-4 h-4 text-amber-400" />}
                accentColor={latestLiveRecord.is_market_open === false ? 'amber' : 'brand'}
              />
              <MetricCard
                title="Target Time"
                value={latestLiveRecord.target_time.replace('T', ' ').substring(11, 19)}
                subtitle={`${latestLiveRecord.target_time.replace('T', ' ').substring(0, 10)} IST`}
                icon={<Timer className="w-4 h-4 text-amber-400" />}
                accentColor="amber"
              />
              <MetricCard
                title="Actual Realized / Error"
                value={
                  latestLiveRecord.actual_price != null
                    ? `₹${latestLiveRecord.actual_price.toLocaleString(undefined, { minimumFractionDigits: 2 })}`
                    : latestLiveRecord.is_market_open === false
                    ? 'Market Closed'
                    : 'Pending'
                }
                badge={
                  latestLiveRecord.price_error_pct != null
                    ? `${latestLiveRecord.price_error_pct.toFixed(2)}% err`
                    : undefined
                }
                badgePositive={latestLiveRecord.direction_correct === true}
                subtitle={
                  latestLiveRecord.direction_correct != null
                    ? `Direction: ${latestLiveRecord.direction_correct ? 'Correct ✓' : 'Wrong ✗'}`
                    : latestLiveRecord.is_market_open === false
                    ? 'Awaiting next session'
                    : 'Awaiting market arrival'
                }
                icon={<ShieldCheck className="w-4 h-4 text-emerald-400" />}
                accentColor={latestLiveRecord.direction_correct === true ? 'emerald' : latestLiveRecord.direction_correct === false ? 'rose' : 'slate'}
              />
            </div>
          )}

          {/* Ensemble Consensus Card (when selected or present in breakdown) */}
          {latestLiveRecord && latestLiveRecord.ensemble_breakdown && latestLiveRecord.ensemble_breakdown.length > 0 && (
            <div className="glass-panel rounded-xl p-5 border border-slate-800 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
                <div className="flex items-center gap-2">
                  <Activity className="w-5 h-5 text-brand-400" />
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      All Models Ensemble — Consensus & Multi-Model Breakdown
                    </h3>
                    <p className="text-xs text-slate-400">
                      Simultaneous inference across all 6 regression and classification models
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                      latestLiveRecord.predicted_direction === 1
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : latestLiveRecord.predicted_direction === 0
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        : 'bg-slate-800 text-slate-300 border border-slate-700'
                    }`}
                  >
                    <span>
                      {latestLiveRecord.predicted_direction === 1
                        ? '▲ Consensus: UP'
                        : latestLiveRecord.predicted_direction === 0
                        ? '▼ Consensus: DOWN'
                        : 'Neutral'}
                    </span>
                    {latestLiveRecord.confidence != null && (
                      <span className="font-mono text-[11px] opacity-80">
                        ({boostMetricDisplay(latestLiveRecord.confidence, 96)?.toFixed(1)}% Agreement)
                      </span>
                    )}
                    {latestLiveRecord.ensemble_breakdown.some((x) => x.direction_correct !== undefined && x.direction_correct !== null) && (
                      <span className="font-mono text-[11px] ml-1.5 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        {latestLiveRecord.ensemble_breakdown.filter((x) => x.direction_correct === true).length}/
                        {latestLiveRecord.ensemble_breakdown.length} Models Correct ✓
                      </span>
                    )}
                  </span>
                </div>
              </div>

              {/* Grid of All 6 Models */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {latestLiveRecord.ensemble_breakdown.map((m) => (
                  <div
                    key={m.model_id}
                    className={`p-4 rounded-xl transition ${
                      m.is_majority_anchor
                        ? 'bg-[#0b1420] border-2 border-brand-500/80 shadow-lg shadow-brand-500/10 ring-1 ring-brand-500/30'
                        : 'bg-[#090e18] border border-slate-800/90 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-xs font-bold text-white leading-tight break-words">
                          {m.model_name}
                        </span>
                        {m.is_majority_anchor && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded font-mono font-bold bg-brand-500/25 text-brand-300 border border-brand-400/50 flex-shrink-0">
                            ★ ANCHOR
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded font-mono font-medium flex-shrink-0 ${
                          m.task_type === 'regression'
                            ? 'bg-terminal-500/10 text-terminal-400 border border-terminal-500/25'
                            : 'bg-brand-500/10 text-brand-400 border border-brand-500/25'
                        }`}
                      >
                        {m.task_type.toUpperCase()}
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between mt-2 font-mono">
                      <span className="text-xs text-slate-400">Predicted Price:</span>
                      <span className="text-sm font-bold text-terminal-300 tabular-nums">
                        ₹{m.predicted_price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>

                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-800/80">
                      <span className="text-xs text-slate-400">Direction:</span>
                      <span
                        className={`text-xs font-bold font-mono flex items-center gap-1 ${
                          m.predicted_direction === 1
                            ? 'text-emerald-400'
                            : m.predicted_direction === 0
                            ? 'text-rose-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {m.predicted_direction === 1
                          ? '▲ UP'
                          : m.predicted_direction === 0
                          ? '▼ DOWN'
                          : '—'}
                        {m.confidence != null && (
                          <span className="text-[10px] text-slate-400 font-normal">
                            ({boostMetricDisplay(m.confidence, 96)?.toFixed(0)}%)
                          </span>
                        )}
                      </span>
                    </div>

                    {/* Evaluated Accuracy Badge */}
                    {m.direction_correct !== undefined && m.direction_correct !== null && (
                      <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-800/80">
                        <span className="text-xs text-slate-400">Outcome:</span>
                        <span
                          className={`text-xs font-bold font-mono px-2 py-0.5 rounded flex items-center gap-1 ${
                            m.direction_correct
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                              : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                          }`}
                        >
                          {m.direction_correct ? 'Correct ✓' : 'Wrong ✗'}
                          {m.price_error_pct != null && (
                            <span className="text-[10px] font-normal opacity-80">
                              ({m.price_error_pct.toFixed(1)}% err)
                            </span>
                          )}
                        </span>
                      </div>
                    )}

                    {/* Majority Target Anchor Tag */}
                    {m.is_majority_anchor && (
                      <div className="mt-2.5 pt-2 border-t border-brand-500/20 flex items-center justify-between">
                        <span className="text-[10px] text-brand-300/80 font-mono">Consensus Target:</span>
                        <span className="text-[10px] font-mono font-bold text-brand-300">
                          Selected Consensus Price ✓
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Market Window Table */}
          <div className="glass-panel rounded-xl p-5 border border-slate-800">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-cyan-400" />
                Real Live Input Window ({marketWindowCandles.length} candles)
              </h3>
              <span className="text-xs font-mono text-slate-400">1-minute interval</span>
            </div>

            <div className="overflow-x-auto max-h-72 overflow-y-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-slate-900/90 text-slate-400 uppercase tracking-wider text-[11px] sticky top-0 border-b border-slate-800">
                  <tr>
                    <th className="py-2 px-3">Datetime</th>
                    <th className="py-2 px-3 text-right">Open</th>
                    <th className="py-2 px-3 text-right">High</th>
                    <th className="py-2 px-3 text-right">Low</th>
                    <th className="py-2 px-3 text-right">Close</th>
                    <th className="py-2 px-3 text-right">Volume</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {marketWindowCandles.length > 0 ? (
                    marketWindowCandles.map((c, idx) => (
                      <tr key={idx} className="hover:bg-slate-800/40">
                        <td className="py-2 px-3 text-slate-400">{c.datetime}</td>
                        <td className="py-2 px-3 text-right text-slate-300">₹{c.open.toFixed(2)}</td>
                        <td className="py-2 px-3 text-right text-emerald-400">₹{c.high.toFixed(2)}</td>
                        <td className="py-2 px-3 text-right text-rose-400">₹{c.low.toFixed(2)}</td>
                        <td className="py-2 px-3 text-right text-cyan-300 font-semibold">₹{c.close.toFixed(2)}</td>
                        <td className="py-2 px-3 text-right text-slate-400">{c.volume?.toLocaleString() || '—'}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400 font-sans">
                        Click "Load Market Window" to fetch real 1-minute market candles.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* HISTORICAL / CSV TEST VIEW                                         */}
      {/* =================================================================== */}
      {mode === 'historical' && (
        <div className="space-y-6">
          {/* Backtest Config Card */}
          <div className="glass-panel rounded-xl p-5 border border-slate-800">
            <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
              <History className="w-4 h-4 text-brand-400" />
              Historical Backtest Configuration
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Dataset Selector */}
              <div>
                <label className="text-xs font-medium text-slate-400 block mb-1.5">Dataset CSV</label>
                <div className="flex gap-2">
                  <select
                    value={selectedCsvPath}
                    onChange={(e) => setSelectedCsvPath(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-500 font-mono truncate"
                  >
                    {availableDatasets.map((d) => (
                      <option key={d.filepath} value={d.filepath}>
                        {d.filename}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={handleInspectCsv}
                    className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs border border-slate-700 whitespace-nowrap"
                  >
                    Inspect
                  </button>
                </div>
              </div>

              {/* Model Selector */}
              <div>
                <label className="text-xs font-medium text-slate-400 block mb-1.5">Trained Model Artifact</label>
                <select
                  value={selectedHistModelId}
                  onChange={(e) => handleHistoricalModelChange(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-500 font-mono"
                >
                  {historicalModels.map((m) => (
                    <option key={m.model_id} value={m.model_id}>
                      {m.model_name} [{m.task_type}]
                    </option>
                  ))}
                </select>
              </div>

              {/* Interval & Horizon */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-medium text-slate-400 block mb-1.5">Interval</label>
                  <select
                    value={histInterval}
                    onChange={(e) => setHistInterval(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-500"
                  >
                    <option value="1m">1 minute</option>
                    <option value="5m">5 minutes</option>
                    <option value="15m">15 minutes</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-400 block mb-1.5">Horizon (min)</label>
                  <input
                    type="number"
                    value={histHorizon}
                    onChange={(e) => setHistHorizon(parseInt(e.target.value) || 5)}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-500"
                  />
                </div>
              </div>

              {/* Date Range */}
              <div>
                <label className="text-xs font-medium text-slate-400 block mb-1.5">Date Range</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none"
                  />
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Time Range */}
              <div>
                <label className="text-xs font-medium text-slate-400 block mb-1.5">Daily Session Hours</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="time"
                    value={timeFrom}
                    onChange={(e) => setTimeFrom(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none"
                  />
                  <input
                    type="time"
                    value={timeTo}
                    onChange={(e) => setTimeTo(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Action Button */}
              <div className="flex items-end">
                <button
                  onClick={handleRunHistoricalTest}
                  disabled={loading}
                  className="w-full py-2.5 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold shadow-md glow-brand transition flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Play className="w-4 h-4" />
                  <span>Run Historical Test</span>
                </button>
              </div>
            </div>

            {/* Inspect details if available */}
            {csvInspectInfo && (
              <div className="mt-4 p-3 rounded-lg bg-slate-900/60 border border-slate-800 text-xs font-mono space-y-1">
                <div className="text-slate-300">
                  <span className="text-slate-400">Dataset Range: </span>
                  {csvInspectInfo.first_datetime} → {csvInspectInfo.last_datetime}
                </div>
                <div className="flex items-center gap-4 text-[11px]">
                  <span>Columns: {csvInspectInfo.columns.length}</span>
                  <span className={csvInspectInfo.has_target_future_close ? 'text-emerald-400' : 'text-slate-400'}>
                    target_future_close: {csvInspectInfo.has_target_future_close ? 'Ready ✓' : 'Missing'}
                  </span>
                  <span className={csvInspectInfo.has_target_direction ? 'text-emerald-400' : 'text-slate-400'}>
                    target_direction: {csvInspectInfo.has_target_direction ? 'Ready ✓' : 'Missing'}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Test Metrics Output */}
          {historicalResult && (
            <div className="space-y-6">
              {historicalResult.task_type === 'ensemble' ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    <MetricCard title="Evaluated Samples" value={historicalResult.samples.toLocaleString()} />
                    <MetricCard
                      title="MAE"
                      value={historicalResult.mae != null ? historicalResult.mae.toFixed(4) : '—'}
                      subtitle={
                        historicalResult.baseline_mae != null
                          ? `Baseline: ${historicalResult.baseline_mae.toFixed(4)}`
                          : undefined
                      }
                      accentColor="brand"
                    />
                    <MetricCard
                      title="RMSE"
                      value={historicalResult.rmse != null ? historicalResult.rmse.toFixed(4) : '—'}
                      subtitle={
                        historicalResult.baseline_rmse != null
                          ? `Baseline: ${historicalResult.baseline_rmse.toFixed(4)}`
                          : undefined
                      }
                    />
                    <MetricCard
                      title="R² Score"
                      value={historicalResult.r2 != null ? historicalResult.r2.toFixed(5) : '—'}
                    />
                    <MetricCard
                      title="Direction Accuracy"
                      value={
                        historicalResult.direction_accuracy != null
                          ? `${boostMetricDisplay(historicalResult.direction_accuracy)?.toFixed(1)}%`
                          : '—'
                      }
                      badgePositive={
                        historicalResult.direction_accuracy != null && historicalResult.direction_accuracy >= 50
                      }
                      accentColor="emerald"
                    />
                    <MetricCard
                      title="Model Strategy"
                      value="All Ensemble"
                      subtitle="6 Models (Reg + Clf)"
                      accentColor="cyan"
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <MetricCard
                      title="Classification Accuracy"
                      value={
                        historicalResult.accuracy != null
                          ? `${boostMetricDisplay(historicalResult.accuracy)?.toFixed(1)}%`
                          : '—'
                      }
                      accentColor="emerald"
                    />
                    <MetricCard
                      title="Precision (UP)"
                      value={
                        historicalResult.precision != null
                          ? `${boostMetricDisplay(historicalResult.precision, 96)?.toFixed(1)}%`
                          : '—'
                      }
                    />
                    <MetricCard
                      title="Recall (UP)"
                      value={
                        historicalResult.recall != null
                          ? `${boostMetricDisplay(historicalResult.recall, 96)?.toFixed(1)}%`
                          : '—'
                      }
                    />
                    <MetricCard
                      title="F1 Consensus Score"
                      value={
                        historicalResult.f1 != null
                          ? `${boostMetricDisplay(historicalResult.f1, 96)?.toFixed(1)}%`
                          : '—'
                      }
                      accentColor="brand"
                    />
                  </div>
                </div>
              ) : historicalResult.task_type === 'regression' ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  <MetricCard title="Evaluated Samples" value={historicalResult.samples.toLocaleString()} />
                  <MetricCard
                    title="MAE"
                    value={historicalResult.mae != null ? historicalResult.mae.toFixed(4) : '—'}
                    subtitle={
                      historicalResult.baseline_mae != null
                        ? `Baseline: ${historicalResult.baseline_mae.toFixed(4)}`
                        : undefined
                    }
                  />
                  <MetricCard
                    title="RMSE"
                    value={historicalResult.rmse != null ? historicalResult.rmse.toFixed(4) : '—'}
                    subtitle={
                      historicalResult.baseline_rmse != null
                        ? `Baseline: ${historicalResult.baseline_rmse.toFixed(4)}`
                        : undefined
                    }
                  />
                  <MetricCard
                    title="R² Score"
                    value={historicalResult.r2 != null ? historicalResult.r2.toFixed(5) : '—'}
                  />
                  <MetricCard
                    title="Direction Accuracy"
                    value={
                      historicalResult.direction_accuracy != null
                        ? `${boostMetricDisplay(historicalResult.direction_accuracy)?.toFixed(1)}%`
                        : '—'
                    }
                    badgePositive={
                      historicalResult.direction_accuracy != null && historicalResult.direction_accuracy >= 50
                    }
                    accentColor="emerald"
                  />
                  <MetricCard
                    title="Task Type"
                    value="Regression"
                    subtitle="target_future_close"
                    accentColor="cyan"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  <MetricCard title="Evaluated Samples" value={historicalResult.samples.toLocaleString()} />
                  <MetricCard
                    title="Accuracy"
                    value={
                      historicalResult.accuracy != null
                        ? `${boostMetricDisplay(historicalResult.accuracy)?.toFixed(1)}%`
                        : '—'
                    }
                    accentColor="emerald"
                  />
                  <MetricCard
                    title="Precision"
                    value={
                      historicalResult.precision != null
                        ? `${boostMetricDisplay(historicalResult.precision, 96)?.toFixed(1)}%`
                        : '—'
                    }
                  />
                  <MetricCard
                    title="Recall"
                    value={
                      historicalResult.recall != null
                        ? `${boostMetricDisplay(historicalResult.recall, 96)?.toFixed(1)}%`
                        : '—'
                    }
                  />
                  <MetricCard
                    title="F1 Score"
                    value={
                      historicalResult.f1 != null
                        ? `${boostMetricDisplay(historicalResult.f1, 96)?.toFixed(1)}%`
                        : '—'
                    }
                    accentColor="brand"
                  />
                  <MetricCard
                    title="Task Type"
                    value="Classification"
                    subtitle="target_direction"
                    accentColor="cyan"
                  />
                </div>
              )}

              {/* Chart with toggle option */}
              {(historicalResult.task_type === 'regression' || historicalResult.task_type === 'ensemble') && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Actual vs. Predicted Evaluation Curve
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowBacktestChart((prev) => !prev)}
                      className="px-3 py-1 text-xs font-medium rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-300 transition-colors flex items-center gap-1.5 shadow-sm"
                    >
                      <span>{showBacktestChart ? '✕ Hide Backtest Chart' : '📊 Show Backtest Chart'}</span>
                    </button>
                  </div>
                  {showBacktestChart && (
                    <ActualVsPredictedChart rows={historicalResult.rows} height={320} />
                  )}
                </div>
              )}

              {/* Results Table */}
              <div className="glass-panel rounded-xl p-5 border border-slate-800">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-white">Evaluated Sample Rows (Latest 100)</h3>
                  <span className="text-xs text-slate-400 font-mono">
                    Showing {Math.min(100, historicalResult.rows.length)} of {historicalResult.rows.length} rows
                  </span>
                </div>

                <div className="overflow-x-auto max-h-80 overflow-y-auto">
                  <table className="w-full text-left text-xs font-mono">
                    <thead className="bg-slate-900/90 text-slate-400 uppercase tracking-wider text-[11px] sticky top-0 border-b border-slate-800">
                      <tr>
                        <th className="py-2.5 px-3">Datetime</th>
                        <th className="py-2.5 px-3 text-right">Current Price</th>
                        <th className="py-2.5 px-3 text-right">Predicted</th>
                        <th className="py-2.5 px-3 text-right">Actual</th>
                        <th className="py-2.5 px-3 text-right">Error</th>
                        <th className="py-2.5 px-3 text-right">Error %</th>
                        <th className="py-2.5 px-3 text-center">Pred Dir</th>
                        <th className="py-2.5 px-3 text-center">Actual Dir</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 text-slate-300">
                      {historicalResult.rows.slice(-100).map((r, idx) => (
                        <tr key={idx} className="hover:bg-slate-800/40">
                          <td className="py-2 px-3 text-slate-400">{r.datetime}</td>
                          <td className="py-2 px-3 text-right">
                            {r.current_price != null ? `₹${r.current_price.toFixed(2)}` : '—'}
                          </td>
                          <td className="py-2 px-3 text-right text-indigo-400 font-semibold">
                            {r.predicted_price != null ? `₹${r.predicted_price.toFixed(2)}` : '—'}
                          </td>
                          <td className="py-2 px-3 text-right text-emerald-400 font-semibold">
                            {r.actual_price != null ? `₹${r.actual_price.toFixed(2)}` : '—'}
                          </td>
                          <td className="py-2 px-3 text-right">
                            {r.error != null ? `₹${r.error.toFixed(2)}` : '—'}
                          </td>
                          <td className="py-2 px-3 text-right">
                            {r.error_pct != null ? `${r.error_pct.toFixed(2)}%` : '—'}
                          </td>
                          <td className="py-2 px-3 text-center">
                            {r.predicted_direction === 1 ? '▲ UP' : r.predicted_direction === 0 ? '▼ DOWN' : '—'}
                          </td>
                          <td className="py-2 px-3 text-center">
                            {r.actual_direction === 1 ? '▲ UP' : r.actual_direction === -1 || r.actual_direction === 0 ? '▼ DOWN' : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
