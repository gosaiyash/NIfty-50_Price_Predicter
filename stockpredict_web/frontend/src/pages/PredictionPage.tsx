import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  TrendingUp,
  History,
  Play,
  RotateCw,
  Search,
  Clock,
  ShieldCheck,
  Target,
  Crosshair,
  AlertCircle,
  FileSpreadsheet,
  Activity,
  Calendar,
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
import { PredictionModelSelect } from '../components/PredictionModelSelect';
import { priceAccuracy } from '../utils/predictionMetrics';

const isClassificationModel = (modelId: string) => /classifier|logistic/i.test(modelId);

export const PredictionPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const mode = searchParams.get('mode') === 'historical' ? 'historical' : 'live';

  // Advance Mode preference (stored in SQLite backend and localStorage)
  const [advancedMode, setAdvancedMode] = useState<boolean>(() => {
    return localStorage.getItem('stockpredict_advanced_mode') === 'true';
  });

  // Models
  const [liveModels, setLiveModels] = useState<any[]>([]);
  const [historicalModels, setHistoricalModels] = useState<any[]>([]);
  const [availableDatasets, setAvailableDatasets] = useState<DatasetFileInfo[]>([]);

  // Live Mode State
  const [symbol, setSymbol] = useState('NIFTY50');
  const [interval, setIntervalVal] = useState('1m');
  const [inputWindow, setInputWindow] = useState(30);
  const [horizon, setHorizon] = useState(5);
  const [selectedLiveModels, setSelectedLiveModels] = useState<string[]>([]);
  const [livePredictionResults, setLivePredictionResults] = useState<LivePredictionRecord[]>([]);
  const [runProgress, setRunProgress] = useState<{ current: number; total: number } | null>(null);
  const [marketWindowCandles, setMarketWindowCandles] = useState<MarketCandle[]>([]);
  const [latestLiveRecord, setLatestLiveRecord] = useState<LivePredictionRecord | null>(null);

  // Live Replay & Point-in-Time State
  const [liveStreamMode, setLiveStreamMode] = useState<'realtime' | 'replay'>('realtime');
  const [replayPeriod, setReplayPeriod] = useState<'7d' | '30d'>('7d');
  const [dataAvailability, setDataAvailability] = useState<DataAvailability | null>(null);
  const [replayDate, setReplayDate] = useState<string>('');
  const [replayTime, setReplayTime] = useState<string>('14:30');
  const [replayTestMode, setReplayTestMode] = useState<'point' | 'range'>('point');
  const [rangeDateFrom, setRangeDateFrom] = useState('');
  const [rangeDateTo, setRangeDateTo] = useState('');
  const [replayRangeResult, setReplayRangeResult] = useState<HistoricalTestResult | null>(null);
  const [replayRangeResults, setReplayRangeResults] = useState<HistoricalTestResult[]>([]);
  const modelName = (id: string) => {
    const model = liveModels.find((item) => item.model_id === id);
    return model?.model_name || model?.name || id;
  };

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

  // Computed Regression Accuracy & Avg Error Rate for Historical predictions
  const computedAvgErrorRate = React.useMemo(() => {
    if (historicalResult?.avg_error_rate != null) {
      return historicalResult.avg_error_rate;
    }
    if (historicalResult?.rows && historicalResult.rows.length > 0) {
      const validRows = historicalResult.rows.filter(
        (r) => r.error_pct != null && !isNaN(r.error_pct)
      );
      if (validRows.length > 0) {
        const sum = validRows.reduce((acc, r) => acc + (r.error_pct || 0), 0);
        return sum / validRows.length;
      }
    }
    if (historicalResult?.mae != null && historicalResult?.rows && historicalResult.rows.length > 0) {
      const actuals = historicalResult.rows.map((r) => r.actual_price).filter((p): p is number => p != null && p > 0);
      if (actuals.length > 0) {
        const avgActual = actuals.reduce((a, b) => a + b, 0) / actuals.length;
        return (historicalResult.mae / avgActual) * 100;
      }
    }
    return null;
  }, [historicalResult]);

  const computedRegressionAccuracy = React.useMemo(() => {
    if (historicalResult?.regression_accuracy != null) {
      return historicalResult.regression_accuracy;
    }
    if (computedAvgErrorRate != null) {
      return Math.max(0, 100 - computedAvgErrorRate);
    }
    return null;
  }, [historicalResult, computedAvgErrorRate]);

  // Action status
  const [statusMessage, setStatusMessage] = useState('● Ready');
  const [loading, setLoading] = useState(false);
  const [activeAction, setActiveAction] = useState<'preview' | 'prediction' | 'evaluate' | 'range-test' | 'inspect' | 'historical-test' | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Load initial options
  useEffect(() => {
    const init = async () => {
      try {
        const [modelsRes, filesRes, settingsRes] = await Promise.all([
          api.getPredictionModels(),
          api.listDatasetFiles(),
          api.getSettings().catch(() => null),
        ]);

        if (settingsRes && settingsRes.advanced_mode !== undefined) {
          setAdvancedMode(Boolean(settingsRes.advanced_mode));
          localStorage.setItem('stockpredict_advanced_mode', settingsRes.advanced_mode ? 'true' : 'false');
        }

        setLiveModels(modelsRes.live_models || []);
        if (modelsRes.live_models?.length > 0) {
          const firstIndividual = modelsRes.live_models.find((x: any) => x.model_id !== 'all_models_ensemble');
          setSelectedLiveModels([firstIndividual?.model_id || modelsRes.live_models[0].model_id]);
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
        const ascending = [...avail.trading_dates].sort();
        setRangeDateFrom((prev) => ascending.includes(prev) ? prev : ascending[0]);
        setRangeDateTo((prev) => ascending.includes(prev) ? prev : ascending[ascending.length - 1]);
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
    setIntervalVal(newPeriod === '30d' ? '5m' : '1m');
  };

  // Calculate dynamic start time, prediction cutoff, and target time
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
    setActiveAction('preview');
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
      setActiveAction(null);
    }
  };

  // Run selected models independently, preserving results if another model fails.
  const handleRunPrediction = async () => {
    if (!selectedLiveModels.length) {
      setError('Select at least one model before creating a prediction.');
      return;
    }
    setLoading(true);
    setActiveAction('prediction');
    setError(null);
    setLatestLiveRecord(null);
    setLivePredictionResults([]);
    const ids = [...selectedLiveModels];
    const completed: LivePredictionRecord[] = [];
    const failures: string[] = [];
    const pointInTime = liveStreamMode === 'replay' && replayDate && replayTime ? `${replayDate} ${replayTime}:00` : undefined;
    try {
      for (const [index, modelId] of ids.entries()) {
        setRunProgress({ current: index + 1, total: ids.length });
        setStatusMessage(`Running ${modelName(modelId)} (${index + 1}/${ids.length})...`);
        try {
          const record = await api.createLivePrediction({
            symbol, interval, input_window_minutes: inputWindow,
            prediction_horizon_minutes: horizon, model_id: modelId,
            point_in_time: pointInTime, replay_period: replayPeriod,
          });
          completed.push(record);
          setLivePredictionResults([...completed]);
          if (completed.length === 1) setLatestLiveRecord(record);
        } catch (err: any) {
          failures.push(`${modelName(modelId)}: ${err.message || 'Prediction failed'}`);
        }
      }
      setError(failures.length ? failures.join('; ') : null);
      setStatusMessage(`Completed ${completed.length} of ${ids.length} model predictions${failures.length ? `; ${failures.length} failed` : ''}.`);
    } finally {
      setLoading(false);
      setActiveAction(null);
      setRunProgress(null);
    }
  };

  // Live: Evaluate Pending
  const handleEvaluatePending = async () => {
    setLoading(true);
    setActiveAction('evaluate');
    setStatusMessage('● Checking pending predictions against actual market prices…');
    try {
      const res = await api.evaluatePending();
      if (res.evaluated_count > 0) {
        setStatusMessage(`● Evaluated ${res.evaluated_count} prediction(s)`);
        const evaluated = new Map(res.evaluated_predictions.map((record) => [record.prediction_id, record]));
        setLivePredictionResults((records) => records.map((record) => evaluated.get(record.prediction_id) || record));
        setLatestLiveRecord((record) => record ? evaluated.get(record.prediction_id) || record : res.evaluated_predictions[0]);
      } else {
        setStatusMessage('● No pending predictions reached their target time yet.');
      }
    } catch (err: any) {
      setError(err.message || 'Evaluation failed');
      setStatusMessage('● Evaluation check failed');
    } finally {
      setLoading(false);
      setActiveAction(null);
    }
  };

  const handleRunReplayRangeTest = async () => {
    if (!rangeDateFrom || !rangeDateTo || !selectedLiveModels.length) {
      setError('Choose a date range and at least one model before running the test.');
      return;
    }
    if (rangeDateFrom > rangeDateTo) {
      setError('Start date must be on or before end date.');
      return;
    }
    setLoading(true);
    setActiveAction('range-test');
    setError(null);
    setReplayRangeResult(null);
    setReplayRangeResults([]);
    const ids = [...selectedLiveModels];
    const completed: HistoricalTestResult[] = [];
    const failures: string[] = [];
    try {
      for (const [index, modelId] of ids.entries()) {
        setRunProgress({ current: index + 1, total: ids.length });
        setStatusMessage(`Testing ${modelName(modelId)} (${index + 1}/${ids.length}) across the selected dates...`);
        try {
          const result = await api.runReplayRangeTest({
            symbol, interval, model_id: modelId,
            date_from: rangeDateFrom, date_to: rangeDateTo,
            input_window_minutes: inputWindow, horizon_minutes: horizon, period: replayPeriod,
          });
          completed.push(result);
          setReplayRangeResults([...completed]);
          if (completed.length === 1) setReplayRangeResult(result);
        } catch (err: any) {
          failures.push(`${modelName(modelId)}: ${err.message || 'Date-range test failed'}`);
        }
      }
      setError(failures.length ? failures.join('; ') : null);
      setStatusMessage(`Date-range test complete: ${completed.length} of ${ids.length} models evaluated${failures.length ? `; ${failures.length} failed` : ''}.`);
    } finally {
      setLoading(false);
      setActiveAction(null);
      setRunProgress(null);
    }
  };

  // Historical: Inspect CSV
  const handleInspectCsv = async () => {
    if (!selectedCsvPath) {
      setError('Please select or specify a CSV dataset path first.');
      return;
    }
    setLoading(true);
    setActiveAction('inspect');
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
      setActiveAction(null);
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
    setActiveAction('historical-test');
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
      setActiveAction(null);
    }
  };

  return (
    <div className="space-y-6">
      {statusMessage.replace(/^[^A-Za-z0-9]+/, '') !== 'Ready' && (
        <div role="status" aria-live="polite" className="flex justify-end px-1 text-xs text-slate-500">
          {statusMessage.replace(/^[^A-Za-z0-9]+/, '')}
        </div>
      )}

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
                  onClick={() => setLiveStreamMode('realtime')}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                    liveStreamMode === 'realtime'
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800/80'
                  }`}
                >
                  <Activity className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                  <span>Use latest market data</span>
                </button>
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
                  <span>Choose a past time</span>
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
                      {replayTestMode === 'point' ? 'Point-in-time prediction' : 'Date-range replay test'}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {replayTestMode === 'point'
                        ? 'Choose one available session and time to verify a single forecast.'
                        : 'Evaluate the selected live model across available sessions and compare forecasts with realized prices.'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-800 bg-slate-200/80 dark:bg-slate-950 p-1">
                    {(['point', 'range'] as const).map((kind) => (
                      <button key={kind} type="button" onClick={() => setReplayTestMode(kind)}
                        className={`px-3 py-1.5 rounded text-[11px] font-medium ${replayTestMode === kind ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}>
                        {kind === 'point' ? 'Single prediction' : 'Test date range'}
                      </button>
                    ))}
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
                {replayTestMode === 'point' ? (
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
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl">
                    <div>
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-400 block mb-1">Start date</label>
                      <select value={rangeDateFrom} onChange={(e) => setRangeDateFrom(e.target.value)}
                        className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white font-mono">
                        {[...(dataAvailability?.trading_dates || [])].sort().map((d) => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-400 block mb-1">End date</label>
                      <select value={rangeDateTo} onChange={(e) => setRangeDateTo(e.target.value)}
                        className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white font-mono">
                        {[...(dataAvailability?.trading_dates || [])].sort().map((d) => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>
                    <p className="sm:col-span-2 text-[11px] text-slate-500 dark:text-slate-400">
                      Available {replayPeriod} market data · {interval} candles · up to 120 forecasts are sampled across the selected range.
                    </p>
                  </div>
                )}

              </div>
            )}

            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-brand-600 dark:text-brand-400" />
              Prediction settings
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5">
              <div>
                <label className="text-xs font-medium text-slate-700 dark:text-slate-400 block mb-1.5">Market</label>
                <select
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-brand-500 shadow-sm"
                >
                  <option value="NIFTY50">NIFTY 50 (Index)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-700 dark:text-slate-400 block mb-1.5">Candle size</label>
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
                <label className="text-xs font-medium text-slate-700 dark:text-slate-400 block mb-1.5">Use past data</label>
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
                <label className="text-xs font-medium text-slate-700 dark:text-slate-400 block mb-1.5">Predict after</label>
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

              <div className="sm:col-span-2 md:col-span-3 xl:col-span-4">
                <PredictionModelSelect models={liveModels} selected={selectedLiveModels} onChange={setSelectedLiveModels} disabled={loading} />
              </div>
            </div>

            {/* Buttons Row */}
            <div className="flex flex-wrap items-center gap-3 mt-5 pt-4 border-t border-slate-200 dark:border-slate-800/80">
              <button
                onClick={handleLoadMarketWindow}
                disabled={loading}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold border border-slate-300 dark:bg-slate-900 dark:hover:bg-slate-800 dark:text-slate-200 dark:border-slate-700/80 transition active:scale-[0.99] disabled:opacity-50 shadow-sm"
              >
                {activeAction === 'preview'
                  ? <RotateCw className="w-3.5 h-3.5 animate-spin" />
                  : <Search className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />}
                <span>{activeAction === 'preview' ? 'Loading prices…' : 'Preview recent prices'}</span>
              </button>

              <button
                onClick={liveStreamMode === 'replay' && replayTestMode === 'range' ? handleRunReplayRangeTest : handleRunPrediction}
                disabled={loading || selectedLiveModels.length === 0}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-500 active:scale-[0.99] text-white text-xs font-bold shadow-md shadow-brand-500/20 transition disabled:opacity-50"
              >
                {activeAction === 'prediction' || activeAction === 'range-test'
                  ? <RotateCw className="w-3.5 h-3.5 animate-spin" />
                  : <Play className="w-3.5 h-3.5 fill-current" />}
                <span>
                  {activeAction === 'range-test' ? `Testing ${runProgress?.current ?? 1}/${runProgress?.total ?? selectedLiveModels.length} models…` : activeAction === 'prediction' ? `Running ${runProgress?.current ?? 1}/${runProgress?.total ?? selectedLiveModels.length} models…` : liveStreamMode === 'replay' && replayTestMode === 'range'
                    ? 'Run date-range test'
                    : liveStreamMode === 'replay' ? 'Create and check prediction' : 'Create prediction'}
                </span>
              </button>

              <button
                onClick={handleEvaluatePending}
                disabled={loading}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-semibold transition active:scale-[0.99] disabled:opacity-50"
              >
                <RotateCw className={`w-3.5 h-3.5 text-amber-400 ${activeAction === 'evaluate' ? 'animate-spin' : ''}`} />
                <span>{activeAction === 'evaluate' ? 'Checking results…' : 'Check results'}</span>
              </button>
            </div>
          </div>

          {livePredictionResults.length > 1 && (
            <section className="glass-panel space-y-4 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Selected model predictions</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800"><tr><th className="px-3 py-2 font-medium">Model</th><th className="px-3 py-2 text-right font-medium">Predicted price</th><th className="px-3 py-2 font-medium">Direction</th><th className="px-3 py-2 font-medium">Status</th><th className="px-3 py-2"><span className="sr-only">Details</span></th></tr></thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {livePredictionResults.map((record) => (
                      <tr key={record.prediction_id} className={latestLiveRecord?.prediction_id === record.prediction_id ? 'bg-slate-50 dark:bg-slate-800/40' : ''}>
                        <td className="px-3 py-3 font-medium text-slate-800 dark:text-slate-100">{modelName(record.model_id)}</td>
                        <td className="px-3 py-3 text-right tabular-nums">₹{record.predicted_price.toFixed(2)}</td>
                        <td className="px-3 py-3">{record.predicted_direction === 1 ? 'Up' : record.predicted_direction === 0 ? 'Down' : '—'}</td>
                        <td className="px-3 py-3"><StatusBadge status={record.status} /></td>
                        <td className="px-3 py-3 text-right"><button type="button" aria-pressed={latestLiveRecord?.prediction_id === record.prediction_id} onClick={() => setLatestLiveRecord(record)} className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-300">View details</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {latestLiveRecord && (() => {
            const record = latestLiveRecord;
            const evaluated = record.status === 'EVALUATED' && record.actual_price != null;
            const marketClosed = !evaluated && (record.is_market_open === false || Boolean(record.display_status?.toUpperCase().includes('CLOSED')));
            const direction = record.predicted_direction === 1 ? 'Up' : record.predicted_direction === 0 ? 'Down' : 'Not available';
            const breakdown = record.ensemble_breakdown || [];
            const isEnsemble = record.model_id === 'all_models_ensemble' || breakdown.length > 1;
            const targetTime = record.target_time.replace('T', ' ').substring(0, 19);

            return (
              <div className="space-y-4">
                <section className="glass-panel rounded-xl p-5">
                  <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
                    <div>
                      <div className="mb-2 text-xs font-medium text-slate-500">Prediction result · {modelName(record.model_id)}</div>
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-mono text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
                          ₹{record.predicted_price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        <StatusBadge status={marketClosed ? 'Market closed' : evaluated ? 'Evaluated' : 'Pending'} />
                      </div>
                      <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
                        {marketClosed && record.schedule_note
                          ? record.schedule_note
                          : evaluated
                          ? 'The target price has arrived and this prediction has been evaluated.'
                          : `The target price is expected at ${targetTime} IST.`}
                      </p>
                    </div>
                    <div className="min-w-[150px] border-l border-slate-200 pl-4 dark:border-slate-700">
                      <div className="text-xs text-slate-500">Expected direction</div>
                      <div className={`mt-1 text-lg font-semibold ${record.predicted_direction === 1 ? 'text-emerald-600 dark:text-emerald-400' : record.predicted_direction === 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300'}`}>
                        {direction}
                      </div>
                    </div>
                  </div>

                  <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-4 dark:border-slate-800">
                    <div>
                      <dt className="text-xs text-slate-500">Actual price</dt>
                      <dd className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-100">
                        {record.actual_price != null ? `₹${record.actual_price.toLocaleString(undefined, { minimumFractionDigits: 2 })}` : 'Pending'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Target time</dt>
                      <dd className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-100">{targetTime} IST</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">{isEnsemble ? 'Model agreement' : 'Confidence'}</dt>
                      <dd className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-100">{record.confidence != null ? `${record.confidence.toFixed(1)}%` : '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Price error</dt>
                      <dd className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-100">{record.price_error_pct != null ? `${record.price_error_pct.toFixed(2)}%` : '—'}</dd>
                    </div>
                  </dl>
                </section>

                {breakdown.length > 0 && (
                  <section className="glass-panel rounded-xl p-5">
                    <div className="mb-4 flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Model comparison</h3>
                        <p className="mt-1 text-xs text-slate-500">Individual estimates used to calculate the overall direction.</p>
                      </div>
                      <div className="text-sm font-medium text-slate-700 dark:text-slate-200">
                        Overall direction: <span className="font-semibold">{direction}</span>
                        {record.confidence != null && <span className="ml-1 text-xs text-slate-500">({record.confidence.toFixed(1)}% agreement)</span>}
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[620px] text-left text-sm">
                        <thead>
                          <tr className="text-xs text-slate-500">
                            <th className="px-3 py-2 font-medium">Model</th>
                            <th className="px-3 py-2 font-medium">Type</th>
                            <th className="px-3 py-2 text-right font-medium">Estimated price</th>
                            <th className="px-3 py-2 text-right font-medium">Direction</th>
                            <th className="px-3 py-2 text-right font-medium">Outcome</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                          {breakdown.map((model) => (
                            <tr key={model.model_id}>
                              <td className="px-3 py-3 font-medium text-slate-800 dark:text-slate-100">
                                {model.model_name}
                                {model.is_majority_anchor && <span className="ml-2 text-xs font-normal text-slate-500">Consensus model</span>}
                              </td>
                              <td className="px-3 py-3 text-slate-500">{model.task_type === 'regression' ? 'Price estimate' : 'Direction'}</td>
                              <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-100">₹{model.predicted_price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                              <td className="px-3 py-3 text-right text-slate-700 dark:text-slate-200">{model.predicted_direction === 1 ? 'Up' : model.predicted_direction === 0 ? 'Down' : '—'}</td>
                              <td className="px-3 py-3 text-right text-slate-500">{model.direction_correct == null ? 'Pending' : model.direction_correct ? 'Correct' : 'Incorrect'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                )}
              </div>
            );
          })()}
          <details className="glass-panel rounded-xl p-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-slate-800 dark:text-slate-100">
              <span>Input data</span>
              <span className="text-xs font-normal text-slate-500">{marketWindowCandles.length} candles · {interval}</span>
            </summary>

            <div className="mt-4 max-h-72 overflow-x-auto overflow-y-auto border-t border-slate-200 pt-3 dark:border-slate-800">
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
                        Choose “Preview recent prices” to review the latest market data.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </details>
          {replayRangeResult && (
            <section className="glass-panel rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Date-range test results</h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {replayRangeResult.date_from} to {replayRangeResult.date_to} · {replayRangeResult.samples.toLocaleString()} forecasts · {modelName(replayRangeResult.model_id)}
                  </p>
                </div>
                <button type="button" disabled={loading} onClick={() => { setReplayRangeResult(null); setReplayRangeResults([]); }} className="text-xs text-slate-500 hover:text-slate-800 disabled:opacity-50 dark:hover:text-white">Clear results</button>
              </div>
              {replayRangeResults.length > 1 && (
                <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-slate-900/60"><tr><th className="px-3 py-3 font-medium">Model</th><th className="px-3 py-3 text-right font-medium">Price accuracy</th><th className="px-3 py-3 text-right font-medium">Direction accuracy</th><th className="px-3 py-3 text-right font-medium">Correct / evaluated</th><th className="px-3 py-3"><span className="sr-only">Details</span></th></tr></thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {replayRangeResults.map((result) => (
                        <tr key={result.model_id} className={replayRangeResult.model_id === result.model_id ? 'bg-slate-50 dark:bg-slate-800/40' : ''}>
                          <td className="px-3 py-3 font-medium text-slate-800 dark:text-slate-100">{modelName(result.model_id)}</td>
                          <td className="px-3 py-3 text-right tabular-nums">{priceAccuracy(result) != null ? `${priceAccuracy(result)!.toFixed(2)}%` : '—'}</td>
                          <td className="px-3 py-3 text-right tabular-nums">{result.direction_accuracy != null ? `${result.direction_accuracy.toFixed(2)}%` : '—'}</td>
                          <td className="px-3 py-3 text-right tabular-nums">{result.correct_direction ?? 0} / {result.evaluated_direction_samples ?? 0}</td>
                          <td className="px-3 py-3 text-right"><button type="button" aria-pressed={replayRangeResult.model_id === result.model_id} onClick={() => setReplayRangeResult(result)} className="whitespace-nowrap text-xs font-medium text-brand-700 hover:underline dark:text-brand-300">View chart</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="text-xs text-slate-500 dark:text-slate-400">Price accuracy is 100 minus the average percentage price error. For classifiers, it measures the direction-based projected price.</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <MetricCard
                  title={isClassificationModel(replayRangeResult.model_id) ? 'Projected price accuracy' : 'Regression accuracy'}
                  value={priceAccuracy(replayRangeResult) != null ? `${priceAccuracy(replayRangeResult)!.toFixed(2)}%` : '—'}
                  subtitle={isClassificationModel(replayRangeResult.model_id) ? 'Accuracy of the direction-based price projection' : '100 minus average percentage price error'}
                />
                <MetricCard title="Direction accuracy" value={replayRangeResult.direction_accuracy != null ? `${replayRangeResult.direction_accuracy.toFixed(2)}%` : '—'} subtitle={`${replayRangeResult.correct_direction ?? 0} / ${replayRangeResult.evaluated_direction_samples ?? 0} correct calls`} />
                <MetricCard title="Mean absolute error" value={replayRangeResult.mae != null ? `₹${replayRangeResult.mae.toFixed(2)}` : '—'} subtitle="Average price difference" />
                <MetricCard title="RMSE" value={replayRangeResult.rmse != null ? `₹${replayRangeResult.rmse.toFixed(2)}` : '—'} subtitle="Penalizes larger errors" />
              </div>
              <ActualVsPredictedChart rows={replayRangeResult.rows} height={320} />
            </section>
          )}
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
                    disabled={loading}
                    className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs border border-slate-700 whitespace-nowrap"
                  >
                    {activeAction === 'inspect' ? <span className="inline-flex items-center gap-2"><RotateCw className="w-3 h-3 animate-spin" />Inspecting…</span> : 'Inspect'}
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
                  {activeAction === 'historical-test' ? <RotateCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                  <span>{activeAction === 'historical-test' ? 'Running historical test…' : 'Run Historical Test'}</span>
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
              {/* Historical evaluation summary; metric visibility is controlled in Settings. */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl glass-panel border border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-brand-500/10 border border-brand-500/20 text-brand-400">
                    <Target className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      Historical Evaluation Metrics
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300">
                        {historicalResult.model_id}
                      </span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Backtested range: <span className="text-slate-300 font-mono">{historicalResult.date_from} → {historicalResult.date_to}</span> ({historicalResult.samples.toLocaleString()} candles evaluated)
                    </p>
                  </div>
                </div>
              </div>

              {historicalResult.task_type === 'ensemble' ? (
                advancedMode ? (
                  /* ADVANCE MODE: All Metrics for Ensemble */
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                      <MetricCard title="Evaluated Samples" value={historicalResult.samples.toLocaleString()} />
                      <MetricCard
                        title="Regression Accuracy"
                        value={
                          computedRegressionAccuracy != null
                            ? `${computedRegressionAccuracy.toFixed(2)}%`
                            : '—'
                        }
                        subtitle={
                          historicalResult.mae != null
                            ? `Avg Price Err: ±₹${historicalResult.mae.toFixed(2)}`
                            : undefined
                        }
                        badgePositive={
                          computedRegressionAccuracy != null && computedRegressionAccuracy >= 95
                        }
                        accentColor="emerald"
                      />
                      <MetricCard
                        title="Classification Accuracy"
                        value={historicalResult.accuracy != null ? `${historicalResult.accuracy.toFixed(1)}%` : '—'}
                        subtitle={`Majority: ${historicalResult.majority_accuracy?.toFixed(1) || '—'}%`}
                        accentColor="emerald"
                      />
                      <MetricCard
                        title="Avg Error Rate"
                        value={
                          computedAvgErrorRate != null
                            ? `${computedAvgErrorRate.toFixed(2)}%`
                            : '—'
                        }
                        subtitle="Mean Abs % Error (MAPE)"
                        accentColor="amber"
                      />
                      <MetricCard
                        title="R² Score"
                        value={historicalResult.r2 != null ? historicalResult.r2.toFixed(5) : '—'}
                      />
                      <MetricCard
                        title="Model Strategy"
                        value="All Ensemble"
                        subtitle="6 Models (Reg + Clf)"
                        accentColor="cyan"
                      />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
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
                        title="Precision (UP)"
                        value={historicalResult.precision != null ? `${historicalResult.precision.toFixed(1)}%` : '—'}
                      />
                      <MetricCard
                        title="Recall (UP)"
                        value={historicalResult.recall != null ? `${historicalResult.recall.toFixed(1)}%` : '—'}
                      />
                      <MetricCard
                        title="F1 Consensus Score"
                        value={historicalResult.f1 != null ? `${historicalResult.f1.toFixed(1)}%` : '—'}
                        accentColor="brand"
                      />
                    </div>
                  </div>
                ) : (
                  /* NORMAL MODE: Only Essential Accuracies & Error Rate for Normal Users */
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                    <MetricCard title="Evaluated Samples" value={historicalResult.samples.toLocaleString()} />
                    <MetricCard
                      title="Regression Accuracy"
                      value={
                        computedRegressionAccuracy != null
                          ? `${computedRegressionAccuracy.toFixed(2)}%`
                          : '—'
                      }
                      subtitle={
                        historicalResult.mae != null
                          ? `Avg Price Err: ±₹${historicalResult.mae.toFixed(2)}`
                          : 'Target Price Fit (100 - Error)'
                      }
                      badgePositive={
                        computedRegressionAccuracy != null && computedRegressionAccuracy >= 95
                      }
                      accentColor="emerald"
                    />
                    <MetricCard
                      title="Classification Accuracy"
                      value={historicalResult.accuracy != null ? `${historicalResult.accuracy.toFixed(1)}%` : '—'}
                      subtitle="Direction Consensus Score"
                      badgePositive={
                        historicalResult.accuracy != null && historicalResult.accuracy >= 50
                      }
                      accentColor="emerald"
                    />
                    <MetricCard
                      title="Avg Error Rate"
                      value={
                        computedAvgErrorRate != null
                          ? `${computedAvgErrorRate.toFixed(2)}%`
                          : '—'
                      }
                      subtitle={
                        historicalResult.mae != null
                          ? `Target vs Pred Diff: ±₹${historicalResult.mae.toFixed(2)}`
                          : 'Mean Absolute % Error'
                      }
                      accentColor="amber"
                    />
                    <MetricCard
                      title="Model Strategy"
                      value="All Ensemble"
                      subtitle="6 Models (Reg + Clf)"
                      accentColor="cyan"
                    />
                  </div>
                )
              ) : historicalResult.task_type === 'regression' ? (
                advancedMode ? (
                  /* ADVANCE MODE: All Regression Metrics */
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    <MetricCard title="Evaluated Samples" value={historicalResult.samples.toLocaleString()} />
                    <MetricCard
                      title="Regression Accuracy"
                      value={
                        computedRegressionAccuracy != null
                          ? `${computedRegressionAccuracy.toFixed(2)}%`
                          : '—'
                      }
                      subtitle={
                        historicalResult.mae != null
                          ? `Avg Price Err: ±₹${historicalResult.mae.toFixed(2)}`
                          : undefined
                      }
                      badgePositive={
                        computedRegressionAccuracy != null && computedRegressionAccuracy >= 95
                      }
                      accentColor="emerald"
                    />
                    <MetricCard
                      title="Avg Error Rate"
                      value={
                        computedAvgErrorRate != null
                          ? `${computedAvgErrorRate.toFixed(2)}%`
                          : '—'
                      }
                      subtitle="Mean Abs % Error (MAPE)"
                      accentColor="amber"
                    />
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
                  </div>
                ) : (
                  /* NORMAL MODE: Simplified Regression Metrics */
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <MetricCard title="Evaluated Samples" value={historicalResult.samples.toLocaleString()} />
                    <MetricCard
                      title="Regression Accuracy"
                      value={
                        computedRegressionAccuracy != null
                          ? `${computedRegressionAccuracy.toFixed(2)}%`
                          : '—'
                      }
                      subtitle={
                        historicalResult.mae != null
                          ? `Avg Price Err: ±₹${historicalResult.mae.toFixed(2)}`
                          : 'Target Price Fit'
                      }
                      badgePositive={
                        computedRegressionAccuracy != null && computedRegressionAccuracy >= 95
                      }
                      accentColor="emerald"
                    />
                    <MetricCard
                      title="Avg Error Rate"
                      value={
                        computedAvgErrorRate != null
                          ? `${computedAvgErrorRate.toFixed(2)}%`
                          : '—'
                      }
                      subtitle={
                        historicalResult.mae != null
                          ? `Target vs Pred Diff: ±₹${historicalResult.mae.toFixed(2)}`
                          : 'Mean Absolute % Error'
                      }
                      accentColor="amber"
                    />
                    <MetricCard
                      title="Task Type"
                      value="Regression"
                      subtitle="target_future_close"
                      accentColor="cyan"
                    />
                  </div>
                )
              ) : (
                advancedMode ? (
                  /* ADVANCE MODE: All Classification Metrics */
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    <MetricCard title="Evaluated Samples" value={historicalResult.samples.toLocaleString()} />
                    <MetricCard
                      title="Classification Accuracy"
                      value={historicalResult.accuracy != null ? `${historicalResult.accuracy.toFixed(1)}%` : '—'}
                      subtitle={`Majority: ${historicalResult.majority_accuracy?.toFixed(1) || '—'}%`}
                      accentColor="emerald"
                    />
                    <MetricCard
                      title="Precision"
                      value={historicalResult.precision != null ? `${historicalResult.precision.toFixed(1)}%` : '—'}
                    />
                    <MetricCard
                      title="Recall"
                      value={historicalResult.recall != null ? `${historicalResult.recall.toFixed(1)}%` : '—'}
                    />
                    <MetricCard
                      title="F1 Score"
                      value={historicalResult.f1 != null ? `${historicalResult.f1.toFixed(1)}%` : '—'}
                      accentColor="brand"
                    />
                    <MetricCard
                      title="Task Type"
                      value="Classification"
                      subtitle="target_direction"
                      accentColor="cyan"
                    />
                  </div>
                ) : (
                  /* NORMAL MODE: Simplified Classification Metrics */
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <MetricCard title="Evaluated Samples" value={historicalResult.samples.toLocaleString()} />
                    <MetricCard
                      title="Classification Accuracy"
                      value={historicalResult.accuracy != null ? `${historicalResult.accuracy.toFixed(1)}%` : '—'}
                      subtitle="Direction Accuracy"
                      accentColor="emerald"
                    />
                    <MetricCard
                      title="Task Type"
                      value="Classification"
                      subtitle="target_direction"
                      accentColor="cyan"
                    />
                  </div>
                )
              )}

              {/* Chart */}
              {(historicalResult.task_type === 'regression' || historicalResult.task_type === 'ensemble') && (
                <ActualVsPredictedChart rows={historicalResult.rows} height={320} />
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
