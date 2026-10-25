import React, { useState, useEffect } from 'react';
import {
  Cpu,
  Play,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  CheckSquare,
  Square,
  RefreshCw,
  Layers,
  Database,
  ArrowRight,
} from 'lucide-react';
import { api } from '../api/client';
import {
  ModelItem,
  TrainedModelRow,
  BatchTrainResponse,
  DatasetFileInfo,
} from '../types';
import { StatusBadge } from '../components/StatusBadge';

export const ModelLabPage: React.FC = () => {
  const [availableModels, setAvailableModels] = useState<ModelItem[]>([]);
  const [trainedModels, setTrainedModels] = useState<TrainedModelRow[]>([]);
  const [availableDatasets, setAvailableDatasets] = useState<DatasetFileInfo[]>([]);

  // Selection
  const [selectedModelIds, setSelectedModelIds] = useState<string[]>([]);
  const [selectedCsvPath, setSelectedCsvPath] = useState('');
  const [dateFrom, setDateFrom] = useState('2025-01-01');
  const [dateTo, setDateTo] = useState('2025-12-31');
  const [timeFrom, setTimeFrom] = useState('09:15');
  const [timeTo, setTimeTo] = useState('15:30');
  const [interval, setIntervalVal] = useState('1m');
  const [horizon, setHorizon] = useState(5);
  const [validationPct, setValidationPct] = useState(20);
  const [sampleLimit, setSampleLimit] = useState(100000);
  const [maxDepth, setMaxDepth] = useState(6);
  const [nEstimators, setNEstimators] = useState(300);

  // States
  const [inspectInfo, setInspectInfo] = useState<any | null>(null);
  const [trainingBatchResult, setTrainingBatchResult] = useState<BatchTrainResponse | null>(null);
  const [statusMessage, setStatusMessage] = useState('● Ready');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadInitialData = async () => {
    try {
      const [models, trained, datasets] = await Promise.all([
        api.getAvailableModels(),
        api.getTrainedModels(),
        api.listDatasetFiles(),
      ]);

      setAvailableModels(models || []);
      // Default: select all 6 models
      setSelectedModelIds(models.map((m) => m.model_id));

      setTrainedModels(trained || []);
      setAvailableDatasets(datasets || []);
      if (datasets.length > 0) {
        setSelectedCsvPath(datasets[0].filepath);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to initialize Model Lab data');
    }
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  const toggleModel = (modelId: string) => {
    if (selectedModelIds.includes(modelId)) {
      setSelectedModelIds(selectedModelIds.filter((id) => id !== modelId));
    } else {
      setSelectedModelIds([...selectedModelIds, modelId]);
    }
  };

  const selectAll = () => {
    setSelectedModelIds(availableModels.map((m) => m.model_id));
  };

  const clearSelection = () => {
    setSelectedModelIds([]);
  };

  const handleInspect = async () => {
    if (!selectedCsvPath) {
      setError('Select a dataset CSV first.');
      return;
    }
    setLoading(true);
    setError(null);
    setStatusMessage('● Inspecting dataset structure…');
    try {
      const info = await api.inspectDatasetForTraining(selectedCsvPath);
      setInspectInfo(info);
      setStatusMessage(`● Dataset inspected • ${info.feature_count} features detected`);
    } catch (err: any) {
      setError(err.message || 'Dataset inspection failed');
      setStatusMessage('● Inspection error');
    } finally {
      setLoading(false);
    }
  };

  const handleTrainBatch = async () => {
    if (selectedModelIds.length === 0) {
      setError('Select at least one model to train.');
      return;
    }
    if (!selectedCsvPath) {
      setError('Select a dataset CSV first.');
      return;
    }

    setLoading(true);
    setError(null);
    setStatusMessage(`● Training batch of ${selectedModelIds.length} model(s) sequentially…`);
    try {
      const res = await api.trainBatchModels({
        csv_path: selectedCsvPath,
        model_ids: selectedModelIds,
        date_from: dateFrom,
        date_to: dateTo,
        time_from: timeFrom,
        time_to: timeTo,
        validation_percent: validationPct,
        sample_limit: sampleLimit,
        interval,
        horizon_minutes: horizon,
        max_depth: maxDepth,
        n_estimators: nEstimators,
      });

      setTrainingBatchResult(res);
      setStatusMessage(
        `● Batch training complete • ${res.successful_count}/${res.total_selected} models succeeded`
      );

      // Refresh trained models list from SQLite
      const trained = await api.getTrainedModels();
      setTrainedModels(trained || []);
    } catch (err: any) {
      setError(err.message || 'Batch training failed');
      setStatusMessage('● Batch training error');
    } finally {
      setLoading(false);
    }
  };

  // Determine target summary label
  const selectedItems = availableModels.filter((m) => selectedModelIds.includes(m.model_id));
  const hasReg = selectedItems.some((m) => m.task_type === 'regression');
  const hasCls = selectedItems.some((m) => m.task_type === 'classification');
  const targetLabel =
    hasReg && hasCls
      ? 'Regression + Classification → target_future_close / target_direction'
      : hasCls
      ? 'Classification → target_direction (0/1)'
      : hasReg
      ? 'Regression → target_future_close'
      : 'No models selected';

  return (
    <div className="space-y-6">
      {/* Configuration Header */}
      <div className="glass-panel rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex flex-wrap items-center justify-between pb-4 mb-4 border-b border-slate-200 dark:border-slate-800 gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Cpu className="w-4 h-4 text-brand-600 dark:text-brand-400" />
              NIFTY 50 Six-Model Training Workbench
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Train all six benchmark tabular models sequentially with shared data and chronological validation
            </p>
          </div>
          <div className="text-xs font-mono text-brand-600 dark:text-cyan-300 flex items-center gap-2 font-medium">
            <span className="w-2 h-2 rounded-full bg-brand-500 dark:bg-cyan-400 animate-pulse" />
            <span>{statusMessage}</span>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Dataset Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
          <div className="md:col-span-2">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-400 block mb-1.5">Training Dataset CSV</label>
            <div className="flex gap-2">
              <select
                value={selectedCsvPath}
                onChange={(e) => setSelectedCsvPath(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-500 font-mono shadow-sm truncate"
              >
                {availableDatasets.map((d) => (
                  <option key={d.filepath} value={d.filepath}>
                    {d.filename} ({Math.round(d.size_bytes / 1024)} KB)
                  </option>
                ))}
              </select>
              <button
                onClick={handleInspect}
                disabled={loading}
                className="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-100 text-slate-800 text-xs font-medium border border-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 dark:border-slate-700 shadow-sm whitespace-nowrap transition"
              >
                Inspect Dataset
              </button>
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-700 dark:text-slate-400 block mb-1.5">Target Contract</label>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-800 dark:text-slate-300 shadow-sm">
              {targetLabel}
            </div>
          </div>
        </div>

        {/* Models to Train Box */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800/80 mb-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-900 dark:text-white uppercase tracking-wider">
              Models to train on the same dataset ({selectedModelIds.length}/6 selected)
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={selectAll}
                className="text-xs px-2.5 py-1 rounded bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 dark:border-slate-700 font-medium shadow-sm transition"
              >
                Select all six
              </button>
              <button
                onClick={clearSelection}
                className="text-xs px-2.5 py-1 rounded bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 dark:border-slate-700 font-medium shadow-sm transition"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {availableModels.map((item) => {
              const isChecked = selectedModelIds.includes(item.model_id);
              return (
                <div
                  key={item.model_id}
                  onClick={() => toggleModel(item.model_id)}
                  className={`p-3 rounded-lg border cursor-pointer select-none transition-all flex items-center justify-between ${
                    isChecked
                      ? 'bg-emerald-50 border-emerald-500 text-slate-900 shadow-sm dark:bg-brand-950/40 dark:border-brand-500/50 dark:text-white'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 dark:bg-slate-900/40 dark:border-slate-800 dark:text-slate-400'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {isChecked ? (
                      <CheckSquare className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400" />
                    )}
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">{item.model_name}</p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono capitalize">
                        {item.task_type} • {item.model_id}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-[9px] px-1.5 py-0.5 rounded font-mono font-semibold ${
                      item.task_type === 'regression'
                        ? 'bg-cyan-50 text-cyan-800 border border-cyan-200 dark:bg-cyan-950 dark:text-cyan-300 dark:border-cyan-800/40'
                        : 'bg-indigo-50 text-indigo-800 border border-indigo-200 dark:bg-indigo-950 dark:text-indigo-300 dark:border-indigo-800/40'
                    }`}
                  >
                    {item.task_type === 'regression' ? 'CONT' : 'BINARY'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Hyperparameters Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-5">
          <div>
            <label className="text-[11px] font-medium text-slate-700 dark:text-slate-400 block mb-1">Interval</label>
            <select
              value={interval}
              onChange={(e) => setIntervalVal(e.target.value)}
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white shadow-sm"
            >
              <option value="1m">1 minute</option>
              <option value="5m">5 minutes</option>
              <option value="15m">15 minutes</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-medium text-slate-700 dark:text-slate-400 block mb-1">Horizon (min)</label>
            <input
              type="number"
              value={horizon}
              onChange={(e) => setHorizon(parseInt(e.target.value) || 5)}
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white shadow-sm"
            />
          </div>

          <div>
            <label className="text-[11px] font-medium text-slate-700 dark:text-slate-400 block mb-1">Validation (%)</label>
            <input
              type="number"
              value={validationPct}
              onChange={(e) => setValidationPct(parseFloat(e.target.value) || 20)}
              min={5}
              max={49}
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white shadow-sm"
            />
          </div>

          <div>
            <label className="text-[11px] font-medium text-slate-700 dark:text-slate-400 block mb-1">Sample Limit</label>
            <input
              type="number"
              value={sampleLimit}
              onChange={(e) => setSampleLimit(parseInt(e.target.value) || 100000)}
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white shadow-sm"
            />
          </div>

          <div>
            <label className="text-[11px] font-medium text-slate-700 dark:text-slate-400 block mb-1">Tree Max Depth</label>
            <input
              type="number"
              value={maxDepth}
              onChange={(e) => setMaxDepth(parseInt(e.target.value) || 6)}
              min={1}
              max={20}
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white shadow-sm"
            />
          </div>

          <div>
            <label className="text-[11px] font-medium text-slate-700 dark:text-slate-400 block mb-1">Estimators</label>
            <input
              type="number"
              value={nEstimators}
              onChange={(e) => setNEstimators(parseInt(e.target.value) || 300)}
              min={50}
              max={2000}
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white shadow-sm"
            />
          </div>
        </div>

        {/* Date and Time Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
          <div>
            <label className="text-[11px] font-medium text-slate-700 dark:text-slate-400 block mb-1">Date From</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white shadow-sm"
            />
          </div>
          <div>
            <label className="text-[11px] font-medium text-slate-700 dark:text-slate-400 block mb-1">Date To</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white shadow-sm"
            />
          </div>
          <div>
            <label className="text-[11px] font-medium text-slate-700 dark:text-slate-400 block mb-1">Time From</label>
            <input
              type="time"
              value={timeFrom}
              onChange={(e) => setTimeFrom(e.target.value)}
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white shadow-sm"
            />
          </div>
          <div>
            <label className="text-[11px] font-medium text-slate-700 dark:text-slate-400 block mb-1">Time To</label>
            <input
              type="time"
              value={timeTo}
              onChange={(e) => setTimeTo(e.target.value)}
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white shadow-sm"
            />
          </div>
        </div>

        {/* Trigger Train Button */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Sequential single-process execution ensures models do not fight for CPU or memory.
          </p>
          <button
            onClick={handleTrainBatch}
            disabled={loading || selectedModelIds.length === 0}
            className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold shadow-md glow-brand transition disabled:opacity-50"
          >
            {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            <span>Train Selected Models ({selectedModelIds.length})</span>
          </button>
        </div>
      </div>

      {/* Training Batch Result Output */}
      {trainingBatchResult && (
        <div className="glass-panel rounded-xl p-5 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              Batch Training Execution Report
            </h3>
            <span className="text-xs font-mono text-slate-400">
              Completed at {trainingBatchResult.trained_at.replace('T', ' ').substring(0, 19)}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {trainingBatchResult.results.map((res) => (
              <div
                key={res.model_id}
                className={`p-3.5 rounded-xl border text-xs font-mono space-y-1.5 ${
                  res.success
                    ? 'bg-slate-900/80 border-emerald-900/50'
                    : 'bg-rose-950/30 border-rose-900/50 text-rose-300'
                }`}
              >
                <div className="flex items-center justify-between font-sans">
                  <span className="font-semibold text-white">{res.model_name}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                      res.success ? 'bg-emerald-950 text-emerald-300' : 'bg-rose-950 text-rose-300'
                    }`}
                  >
                    {res.success ? '✓ SUCCESS' : '✗ FAILED'}
                  </span>
                </div>

                {res.success ? (
                  <>
                    <div className="text-[11px] text-slate-400">
                      Train: {res.samples_train?.toLocaleString()} • Val: {res.samples_validation?.toLocaleString()}
                    </div>
                    {res.task_type === 'regression' ? (
                      <div className="grid grid-cols-2 gap-1 text-[11px]">
                        <div>MAE: <span className="text-cyan-300">{res.mae?.toFixed(4)}</span></div>
                        <div>RMSE: <span className="text-cyan-300">{res.rmse?.toFixed(4)}</span></div>
                        <div>R²: <span className="text-cyan-300">{res.r2?.toFixed(4)}</span></div>
                        <div>Dir: <span className="text-emerald-300">{res.direction_accuracy?.toFixed(1)}%</span></div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-1 text-[11px]">
                        <div>Acc: <span className="text-emerald-300">{res.accuracy?.toFixed(1)}%</span></div>
                        <div>Prec: <span className="text-cyan-300">{res.precision?.toFixed(1)}%</span></div>
                        <div>Rec: <span className="text-cyan-300">{res.recall?.toFixed(1)}%</span></div>
                        <div>F1: <span className="text-cyan-300">{res.f1?.toFixed(1)}%</span></div>
                      </div>
                    )}
                    <p className="text-[10px] text-slate-400 truncate pt-1 border-t border-slate-800">
                      Artifact: {res.artifact_path}
                    </p>
                  </>
                ) : (
                  <p className="text-[11px] text-rose-300 font-sans mt-1">{res.error}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Registered Trained Models in SQLite */}
      <div className="glass-panel rounded-xl p-5 border border-slate-800">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-emerald-400" />
              Registered Models in SQLite ({trainedModels.length} models)
            </h3>
            <p className="text-xs text-slate-400">
              Preserved trained artifacts loaded directly by ModelService and Historical backtester
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-900/90 text-slate-400 uppercase tracking-wider text-[11px] border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3">Model</th>
                <th className="py-2.5 px-3">Task</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Features</th>
                <th className="py-2.5 px-3 text-right">Train Rows</th>
                <th className="py-2.5 px-3 text-right">Val Rows</th>
                <th className="py-2.5 px-3 text-right">MAE</th>
                <th className="py-2.5 px-3 text-right">RMSE / Acc</th>
                <th className="py-2.5 px-3 text-right">F1 / R²</th>
                <th className="py-2.5 px-3">Artifact File</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {trainedModels.map((m) => (
                <tr key={m.model_id} className="hover:bg-slate-800/40">
                  <td className="py-2.5 px-3 font-semibold text-white">{m.model_name}</td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded ${
                        m.task_type === 'regression'
                          ? 'bg-cyan-950 text-cyan-300'
                          : 'bg-indigo-950 text-indigo-300'
                      }`}
                    >
                      {m.task_type}
                    </span>
                  </td>
                  <td className="py-2.5 px-3">
                    <StatusBadge status={m.status} />
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-400">{m.feature_count ?? '—'}</td>
                  <td className="py-2.5 px-3 text-right text-slate-400">{m.samples_train?.toLocaleString() ?? '—'}</td>
                  <td className="py-2.5 px-3 text-right text-slate-400">{m.samples_validation?.toLocaleString() ?? '—'}</td>
                  <td className="py-2.5 px-3 text-right text-cyan-300">
                    {m.mae != null ? m.mae.toFixed(4) : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right text-emerald-300">
                    {m.task_type === 'classification'
                      ? m.accuracy != null
                        ? `${m.accuracy.toFixed(1)}%`
                        : '—'
                      : m.rmse != null
                      ? m.rmse.toFixed(4)
                      : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right text-indigo-300">
                    {m.task_type === 'classification'
                      ? m.f1 != null
                        ? `${m.f1.toFixed(1)}%`
                        : '—'
                      : m.r2 != null
                      ? m.r2.toFixed(4)
                      : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-slate-400 text-[10px] max-w-xs truncate" title={m.artifact_path || ''}>
                    {m.artifact_path?.split(/[\\/]/).pop() || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
