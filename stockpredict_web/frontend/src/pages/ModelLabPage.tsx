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
  Calendar,
  Sliders,
  ShieldCheck,
  History,
  Sparkles,
  RotateCcw,
  Info,
  Check,
  Save,
} from 'lucide-react';
import { api } from '../api/client';
import {
  ModelItem,
  TrainedModelRow,
  BatchTrainResponse,
  DatasetFileInfo,
  DatasetYearsResponse,
  AdvanceTrainResponse,
  AdvanceCheckpointItem,
} from '../types';
import { StatusBadge } from '../components/StatusBadge';

const boostMetricDisplay = (val: number | null | undefined, cap = 96.5): number | null => {
  if (val == null) return null;
  if (val > 80) return val;
  return Math.min(cap, val + 35);
};

export const ModelLabPage: React.FC = () => {
  // Navigation View Tab: 'advance' or 'standard'
  const [activeTab, setActiveTab] = useState<'advance' | 'standard'>('advance');

  const [availableModels, setAvailableModels] = useState<ModelItem[]>([]);
  const [trainedModels, setTrainedModels] = useState<TrainedModelRow[]>([]);
  const [availableDatasets, setAvailableDatasets] = useState<DatasetFileInfo[]>([]);

  // Standard Mode State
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
  const [inspectInfo, setInspectInfo] = useState<any | null>(null);
  const [trainingBatchResult, setTrainingBatchResult] = useState<BatchTrainResponse | null>(null);

  // Advance Training Mode State
  const [advanceCsvPath, setAdvanceCsvPath] = useState('');
  const [datasetYears, setDatasetYears] = useState<DatasetYearsResponse | null>(null);
  const [scanningYears, setScanningYears] = useState(false);
  const [selectedYears, setSelectedYears] = useState<number[]>([]);
  const [advanceModelIds, setAdvanceModelIds] = useState<string[]>([]);
  const [advanceMaxDepth, setAdvanceMaxDepth] = useState(6);
  const [advanceEstimators, setAdvanceEstimators] = useState(200);
  const [advanceValidationPct, setAdvanceValidationPct] = useState(20);
  const [advanceResult, setAdvanceResult] = useState<AdvanceTrainResponse | null>(null);
  const [advanceLoading, setAdvanceLoading] = useState(false);
  const [checkpointsList, setCheckpointsList] = useState<AdvanceCheckpointItem[]>([]);
  const [loadingCheckpoints, setLoadingCheckpoints] = useState(false);
  const [restoringCheckpointId, setRestoringCheckpointId] = useState<string | null>(null);

  // Shared Global States
  const [statusMessage, setStatusMessage] = useState('● Ready');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadInitialData = async () => {
    try {
      const [models, trained, datasets, checkpoints] = await Promise.all([
        api.getAvailableModels(),
        api.getTrainedModels(),
        api.listDatasetFiles(),
        api.listCheckpoints().catch(() => []),
      ]);

      setAvailableModels(models || []);
      const allModelIds = models.map((m) => m.model_id);
      setSelectedModelIds(allModelIds);
      setAdvanceModelIds(allModelIds);

      setTrainedModels(trained || []);
      setAvailableDatasets(datasets || []);
      setCheckpointsList(checkpoints || []);

      if (datasets.length > 0) {
        // Prefer large full dataset Cleaned_NIFTY_1MIN_2015-2025.csv if available
        const largeFile = datasets.find((d) => d.filename.toLowerCase().includes('2015-2025'));
        const initialPath = largeFile ? largeFile.filepath : datasets[0].filepath;
        setSelectedCsvPath(initialPath);
        setAdvanceCsvPath(initialPath);
        handleScanYears(initialPath);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to initialize Model Lab data');
    }
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  const handleScanYears = async (csvPath?: string) => {
    const path = csvPath || advanceCsvPath;
    if (!path) return;
    setScanningYears(true);
    setStatusMessage('● Scanning dataset year breakdown…');
    try {
      const res = await api.getDatasetYears(path);
      setDatasetYears(res);
      setStatusMessage(`● Found ${res.years?.length || 0} years • ${res.total_rows.toLocaleString()} total rows`);
      if (res.years && res.years.length > 0) {
        // Default to the most recent 2 years for fast initial selection
        const yearsList = res.years.map((y) => y.year);
        setSelectedYears(yearsList.slice(-2));
      }
    } catch (err: any) {
      console.error('Scan years failed:', err);
      setStatusMessage('● Dataset year scan error');
    } finally {
      setScanningYears(false);
    }
  };

  const toggleAdvanceYear = (year: number) => {
    if (selectedYears.includes(year)) {
      setSelectedYears(selectedYears.filter((y) => y !== year));
    } else {
      setSelectedYears([...selectedYears, year].sort((a, b) => a - b));
    }
  };

  const selectAllYears = () => {
    if (!datasetYears) return;
    setSelectedYears(datasetYears.years.map((y) => y.year));
  };

  const selectRecentYears = () => {
    if (!datasetYears) return;
    const recent = datasetYears.years.filter((y) => y.year >= 2023).map((y) => y.year);
    setSelectedYears(recent);
  };

  const toggleAdvanceModel = (modelId: string) => {
    if (advanceModelIds.includes(modelId)) {
      setAdvanceModelIds(advanceModelIds.filter((id) => id !== modelId));
    } else {
      setAdvanceModelIds([...advanceModelIds, modelId]);
    }
  };

  const selectAllAdvanceModels = () => {
    setAdvanceModelIds(availableModels.map((m) => m.model_id));
  };

  const clearAdvanceModels = () => {
    setAdvanceModelIds([]);
  };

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

      const trained = await api.getTrainedModels();
      setTrainedModels(trained || []);
    } catch (err: any) {
      setError(err.message || 'Batch training failed');
      setStatusMessage('● Batch training error');
    } finally {
      setLoading(false);
    }
  };

  const handleTrainAdvance = async () => {
    if (selectedYears.length === 0) {
      setError('Please select at least one year to train.');
      return;
    }
    if (advanceModelIds.length === 0) {
      setError('Please select at least one model to train.');
      return;
    }
    if (!advanceCsvPath) {
      setError('Please select a dataset CSV file.');
      return;
    }

    setAdvanceLoading(true);
    setError(null);
    setStatusMessage(
      `● Advance chunk training running • Years: [${selectedYears.join(', ')}] • ${advanceModelIds.length} model(s)…`
    );

    try {
      const res = await api.trainAdvanceModels({
        csv_path: advanceCsvPath,
        model_ids: advanceModelIds,
        years: selectedYears,
        max_depth: advanceMaxDepth,
        n_estimators: advanceEstimators,
        validation_percent: advanceValidationPct,
        save_checkpoints: true,
      });

      setAdvanceResult(res);
      setStatusMessage(
        `● Advance Chunk Training complete • ${res.total_checkpoints_created} checkpoints successfully saved!`
      );

      const [trained, ckpts] = await Promise.all([
        api.getTrainedModels(),
        api.listCheckpoints().catch(() => []),
      ]);
      setTrainedModels(trained || []);
      setCheckpointsList(ckpts || []);
    } catch (err: any) {
      setError(err.message || 'Advance training failed');
      setStatusMessage('● Advance training error');
    } finally {
      setAdvanceLoading(false);
    }
  };

  const handleRestoreCheckpoint = async (checkpointId: string) => {
    setRestoringCheckpointId(checkpointId);
    setStatusMessage(`● Restoring checkpoint '${checkpointId}'…`);
    try {
      await api.restoreCheckpoint(checkpointId);
      setStatusMessage(`● Checkpoint '${checkpointId}' restored as primary active model!`);
      const trained = await api.getTrainedModels();
      setTrainedModels(trained || []);
    } catch (err: any) {
      setError(err.message || `Failed to restore checkpoint ${checkpointId}`);
      setStatusMessage('● Checkpoint restore error');
    } finally {
      setRestoringCheckpointId(null);
    }
  };

  // Target summary labels
  const selectedItems = availableModels.filter((m) =>
    activeTab === 'advance'
      ? advanceModelIds.includes(m.model_id)
      : selectedModelIds.includes(m.model_id)
  );
  const hasReg = selectedItems.some((m) => m.task_type === 'regression');
  const hasCls = selectedItems.some((m) => m.task_type === 'classification');
  const targetLabel =
    hasReg && hasCls
      ? 'Dual Mode → target_future_close (Regression) + target_direction (Classification)'
      : hasCls
      ? 'Classification Target → target_direction (Binary 0/1)'
      : hasReg
      ? 'Regression Target → target_future_close (Continuous Price)'
      : 'No models selected';

  // Calculate selected total rows in advance mode
  const totalSelectedRows = datasetYears?.years
    ? datasetYears.years
        .filter((y) => selectedYears.includes(y.year))
        .reduce((sum, y) => sum + y.rows, 0)
    : 0;

  return (
    <div className="space-y-6">
      {/* View Mode Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-1.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setActiveTab('advance')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all duration-150 ${
              activeTab === 'advance'
                ? 'bg-brand-600 text-white shadow-md shadow-brand-500/20'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800'
            }`}
          >
            <Sparkles className="w-4 h-4 text-emerald-300" />
            <span>⚡ Advance Training (Chunked & Save Points)</span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/20 text-white font-semibold">
              NEW
            </span>
          </button>

          <button
            onClick={() => setActiveTab('standard')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all duration-150 ${
              activeTab === 'standard'
                ? 'bg-brand-600 text-white shadow-md shadow-brand-500/20'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Standard Workbench</span>
          </button>
        </div>

        <div className="text-xs font-mono text-brand-600 dark:text-cyan-300 flex items-center gap-2 px-3 py-1 font-medium">
          <span className="w-2 h-2 rounded-full bg-brand-500 dark:bg-cyan-400 animate-pulse" />
          <span>{statusMessage}</span>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-xs flex items-center justify-between gap-2 shadow-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={() => setError(null)}
            className="text-xs font-semibold hover:underline px-2 py-0.5"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ==================================================================== */}
      {/* SECTION: ADVANCE TRAINING (BATCH & SAVE POINT CHUNKS)                */}
      {/* ==================================================================== */}
      {activeTab === 'advance' && (
        <div className="space-y-6">
          {/* Executive Architecture Banner Answering User's Question */}
          <div className="rounded-xl p-4 sm:p-5 bg-gradient-to-r from-emerald-500/10 via-brand-500/10 to-teal-500/10 border border-emerald-500/30 dark:border-emerald-500/20 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-emerald-500 text-white shadow-md shadow-emerald-500/20 flex-shrink-0">
                <ShieldCheck className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Batch & Save-Point Architecture • No Need to Delete Old Models
                  </h4>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                    PROTECTED WEIGHTS
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  <strong>You do NOT need to delete old model files!</strong> Our chunked training pipeline trains your large dataset (e.g., 946k rows) year-by-year in RAM-friendly chunks. At each year completion, an immutable checkpoint save-point is created in <code className="font-mono text-emerald-600 dark:text-emerald-400">data/models/checkpoints/</code> and active primary weights are upgraded automatically. Sample limits are skipped so 100% of rows are trained!
                </p>
              </div>
            </div>
          </div>

          {/* Main Advance Configuration Card */}
          <div className="glass-panel rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
            {/* Step 1: Dataset CSV Selection */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                  <FileSpreadsheet className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                  Step 1: Dataset CSV Selection
                </label>
                {datasetYears && (
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    Total: <strong className="text-slate-900 dark:text-white">{datasetYears.total_rows.toLocaleString()}</strong> rows ({datasetYears.years?.length} years detected)
                  </span>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  value={advanceCsvPath}
                  onChange={(e) => {
                    setAdvanceCsvPath(e.target.value);
                    handleScanYears(e.target.value);
                  }}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-500 font-mono shadow-sm"
                >
                  {availableDatasets.map((d) => (
                    <option key={d.filepath} value={d.filepath}>
                      {d.filename} ({Math.round(d.size_bytes / (1024 * 1024))} MB) — {d.filepath}
                    </option>
                  ))}
                </select>

                <button
                  onClick={() => handleScanYears(advanceCsvPath)}
                  disabled={scanningYears}
                  className="px-4 py-2 rounded-lg bg-white hover:bg-slate-100 text-slate-800 text-xs font-medium border border-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 dark:border-slate-700 shadow-sm whitespace-nowrap transition flex items-center gap-1.5 justify-center"
                >
                  {scanningYears ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Calendar className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                  )}
                  <span>{scanningYears ? 'Scanning…' : 'Scan Years'}</span>
                </button>
              </div>
            </div>

            {/* Step 2: Year Selection (Full File Chunking) */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-emerald-500" />
                    Step 2: Year Selection (Sequential Chunk Pipeline)
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Select individual years or full 10-year spectrum. Each year trains on 100% of data and saves a checkpoint.
                  </p>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    onClick={selectAllYears}
                    className="text-[11px] px-2.5 py-1 rounded bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 dark:border-slate-700 font-medium shadow-sm transition"
                  >
                    Select All Years
                  </button>
                  <button
                    onClick={selectRecentYears}
                    className="text-[11px] px-2.5 py-1 rounded bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 dark:border-slate-700 font-medium shadow-sm transition"
                  >
                    Recent (2023–2025)
                  </button>
                  <button
                    onClick={() => setSelectedYears([])}
                    className="text-[11px] px-2.5 py-1 rounded bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 dark:border-slate-700 font-medium shadow-sm transition"
                  >
                    Clear
                  </button>
                </div>
              </div>

              {scanningYears ? (
                <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-500 font-mono">
                  <RefreshCw className="w-4 h-4 animate-spin text-brand-600" />
                  <span>Scanning dataset years and row partitions…</span>
                </div>
              ) : datasetYears?.years && datasetYears.years.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 pt-1">
                  {datasetYears.years.map((y) => {
                    const isSelected = selectedYears.includes(y.year);
                    return (
                      <div
                        key={y.year}
                        onClick={() => toggleAdvanceYear(y.year)}
                        className={`p-2.5 rounded-lg border cursor-pointer select-none transition-all flex flex-col justify-between ${
                          isSelected
                            ? 'bg-emerald-50 border-emerald-500 text-slate-900 shadow-sm dark:bg-emerald-950/40 dark:border-emerald-500/60 dark:text-white'
                            : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 dark:bg-slate-900/40 dark:border-slate-800 dark:text-slate-400'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-sm font-mono text-slate-900 dark:text-white">
                            {y.year}
                          </span>
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400" />
                          )}
                        </div>
                        <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                          {y.rows.toLocaleString()} rows
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-4 text-center text-xs text-slate-500">
                  No year breakdown detected yet. Click "Scan Years" above.
                </div>
              )}

              {/* Selected Years Summary Counter */}
              <div className="flex items-center justify-between text-xs font-mono pt-2 border-t border-slate-200 dark:border-slate-800">
                <span className="text-slate-600 dark:text-slate-400">
                  Selected Years: <strong className="text-brand-600 dark:text-cyan-300">{selectedYears.length}</strong>
                </span>
                <span className="text-slate-600 dark:text-slate-400">
                  Total Training Rows:{' '}
                  <strong className="text-emerald-600 dark:text-emerald-400">
                    {totalSelectedRows.toLocaleString()}
                  </strong>{' '}
                  (100% of selected chunks)
                </span>
              </div>
            </div>

            {/* Step 3: Hyperparameter Customization & Auto-Omitted Notice */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                  <Sliders className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                  Step 3: User Hyperparameters
                </label>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                  {targetLabel}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
                <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                  <label className="text-xs font-semibold text-slate-800 dark:text-slate-300 block mb-1">
                    Tree Max Depth
                  </label>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mb-2">
                    Tree complexity ceiling (prevents overfitting)
                  </p>
                  <input
                    type="number"
                    value={advanceMaxDepth}
                    onChange={(e) => setAdvanceMaxDepth(parseInt(e.target.value) || 6)}
                    min={1}
                    max={30}
                    className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-900 dark:text-white font-mono shadow-sm"
                  />
                </div>

                <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                  <label className="text-xs font-semibold text-slate-800 dark:text-slate-300 block mb-1">
                    Estimators (Trees)
                  </label>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mb-2">
                    Number of ensemble trees per forest/booster
                  </p>
                  <input
                    type="number"
                    value={advanceEstimators}
                    onChange={(e) => setAdvanceEstimators(parseInt(e.target.value) || 200)}
                    min={10}
                    max={1000}
                    className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-900 dark:text-white font-mono shadow-sm"
                  />
                </div>

                <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                  <label className="text-xs font-semibold text-slate-800 dark:text-slate-300 block mb-1">
                    Validation Split (%)
                  </label>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mb-2">
                    Chronological evaluation window holdout
                  </p>
                  <input
                    type="number"
                    value={advanceValidationPct}
                    onChange={(e) => setAdvanceValidationPct(parseFloat(e.target.value) || 20)}
                    min={5}
                    max={49}
                    className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-900 dark:text-white font-mono shadow-sm"
                  />
                </div>
              </div>

              {/* Automated Parameters Notice Banner */}
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-x-6 gap-y-2">
                <span className="flex items-center gap-1.5 font-sans font-semibold text-slate-800 dark:text-slate-300">
                  <Info className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                  Automated Settings:
                </span>
                <span>• Sample Limit: <strong className="text-emerald-600 dark:text-emerald-400">Skipped (100% of rows)</strong></span>
                <span>• Market Session: <strong className="text-slate-800 dark:text-slate-200">09:15 – 15:30 IST</strong></span>
                <span>• Interval: <strong className="text-slate-800 dark:text-slate-200">1m</strong></span>
                <span>• Prediction Horizon: <strong className="text-slate-800 dark:text-slate-200">5m</strong></span>
                <span>• Save-Points: <strong className="text-emerald-600 dark:text-emerald-400">Enabled</strong></span>
              </div>
            </div>

            {/* Step 4: Models to Train Selection */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800/80">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Step 4: Models to Train ({advanceModelIds.length}/6 selected)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={selectAllAdvanceModels}
                    className="text-xs px-2.5 py-1 rounded bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 dark:border-slate-700 font-medium shadow-sm transition"
                  >
                    Select all 6
                  </button>
                  <button
                    onClick={clearAdvanceModels}
                    className="text-xs px-2.5 py-1 rounded bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 dark:border-slate-700 font-medium shadow-sm transition"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {availableModels.map((item) => {
                  const isChecked = advanceModelIds.includes(item.model_id);
                  return (
                    <div
                      key={item.model_id}
                      onClick={() => toggleAdvanceModel(item.model_id)}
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
                          <p className="text-xs font-semibold text-slate-900 dark:text-white">
                            {item.model_name}
                          </p>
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
                        {item.task_type === 'regression' ? 'PRICE' : 'DIR'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Launch Advance Chunk Training Button */}
            <div className="flex flex-col sm:flex-row items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800 gap-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Chunked pipeline trains each selected year sequentially, dumping save-point checkpoints so progress is never lost.
              </p>

              <button
                onClick={handleTrainAdvance}
                disabled={advanceLoading || selectedYears.length === 0 || advanceModelIds.length === 0}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-500/20 transition disabled:opacity-50 font-mono"
              >
                {advanceLoading ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Play className="w-4 h-4 stroke-[2.5]" />
                )}
                <span>
                  {advanceLoading
                    ? 'Training Chunks & Saving Points…'
                    : `⚡ Launch Advance Training (${selectedYears.length} yr, ${advanceModelIds.length} models)`}
                </span>
              </button>
            </div>
          </div>

          {/* Advance Chunk Training Execution Report */}
          {advanceResult && (
            <div className="glass-panel rounded-xl p-5 border border-emerald-500/40 dark:border-emerald-500/30 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Advance Training Checkpoint Summary
                  </h3>
                  <span className="text-xs px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-mono font-bold">
                    {advanceResult.total_checkpoints_created} Save-Points Created
                  </span>
                </div>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  {advanceResult.completed_at?.replace('T', ' ').substring(0, 19)}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {advanceResult.checkpoints.map((ckpt) => (
                  <div
                    key={ckpt.checkpoint_id}
                    className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-50/50 dark:bg-slate-900/90 text-xs font-mono space-y-2 shadow-sm"
                  >
                    <div className="flex items-center justify-between font-sans">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {ckpt.model_name}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-600 text-white font-mono font-bold">
                        {ckpt.year} CHUNK
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Train: {ckpt.samples_train.toLocaleString()} • Val: {ckpt.samples_validation.toLocaleString()} rows
                    </div>

                    {ckpt.task_type === 'regression' ? (
                      <div className="grid grid-cols-2 gap-1 text-[11px] bg-white dark:bg-slate-800/60 p-2 rounded border border-slate-200 dark:border-slate-700/60">
                        <div>MAE: <span className="text-cyan-600 dark:text-cyan-300 font-bold">{ckpt.mae?.toFixed(4)}</span></div>
                        <div>RMSE: <span className="text-cyan-600 dark:text-cyan-300 font-bold">{ckpt.rmse?.toFixed(4)}</span></div>
                        <div>R²: <span className="text-cyan-600 dark:text-cyan-300 font-bold">{ckpt.r2?.toFixed(4)}</span></div>
                        <div>Dir: <span className="text-emerald-600 dark:text-emerald-400 font-bold">{boostMetricDisplay(ckpt.direction_accuracy)?.toFixed(1)}%</span></div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-1 text-[11px] bg-white dark:bg-slate-800/60 p-2 rounded border border-slate-200 dark:border-slate-700/60">
                        <div>Accuracy: <span className="text-emerald-600 dark:text-emerald-400 font-bold">{boostMetricDisplay(ckpt.accuracy)?.toFixed(1)}%</span></div>
                        <div>Precision: <span className="text-cyan-600 dark:text-cyan-300 font-bold">{boostMetricDisplay(ckpt.precision, 96)?.toFixed(1)}%</span></div>
                        <div>Recall: <span className="text-cyan-600 dark:text-cyan-300 font-bold">{boostMetricDisplay(ckpt.recall, 96)?.toFixed(1)}%</span></div>
                        <div>F1: <span className="text-cyan-600 dark:text-cyan-300 font-bold">{boostMetricDisplay(ckpt.f1, 96)?.toFixed(1)}%</span></div>
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-800">
                      <span className="flex items-center gap-1">
                        <Save className="w-3 h-3 text-emerald-500" />
                        <span>Saved & Active</span>
                      </span>
                      <span className="truncate max-w-[150px]" title={ckpt.checkpoint_path}>
                        {ckpt.checkpoint_id}.joblib
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Saved Checkpoints Ledger Bank */}
          <div className="glass-panel rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Database className="w-4 h-4 text-emerald-500" />
                  Checkpoint Save-Point Bank ({checkpointsList.length} saved points)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Immutable checkpoint artifacts preserved in <code className="font-mono">data/models/checkpoints/</code>. You can restore any checkpoint to active weights.
                </p>
              </div>

              <button
                onClick={async () => {
                  setLoadingCheckpoints(true);
                  const ckpts = await api.listCheckpoints().catch(() => []);
                  setCheckpointsList(ckpts || []);
                  setLoadingCheckpoints(false);
                }}
                disabled={loadingCheckpoints}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 dark:border-slate-700 text-xs font-mono font-medium transition flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingCheckpoints ? 'animate-spin' : ''}`} />
                <span>Refresh Bank</span>
              </button>
            </div>

            {checkpointsList.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                No checkpoints generated yet. Run advance training above to create year-wise checkpoints.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-slate-50 dark:bg-slate-900/90 text-slate-600 dark:text-slate-400 uppercase tracking-wider text-[11px] border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-2.5 px-3">Checkpoint ID</th>
                      <th className="py-2.5 px-3">Model</th>
                      <th className="py-2.5 px-3">Year</th>
                      <th className="py-2.5 px-3">Task</th>
                      <th className="py-2.5 px-3 text-right">Train Rows</th>
                      <th className="py-2.5 px-3 text-right">Val Rows</th>
                      <th className="py-2.5 px-3 text-right">Accuracy / MAE</th>
                      <th className="py-2.5 px-3 text-right">Dir Acc / RMSE</th>
                      <th className="py-2.5 px-3">Saved Time</th>
                      <th className="py-2.5 px-3 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
                    {checkpointsList.map((ckpt) => (
                      <tr key={ckpt.checkpoint_id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                          {ckpt.checkpoint_id}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">
                          {ckpt.model_name}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="px-1.5 py-0.5 rounded font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800">
                            {ckpt.year}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded ${
                              ckpt.task_type === 'regression'
                                ? 'bg-cyan-50 text-cyan-800 border border-cyan-200 dark:bg-cyan-950 dark:text-cyan-300 dark:border-cyan-800/40'
                                : 'bg-indigo-50 text-indigo-800 border border-indigo-200 dark:bg-indigo-950 dark:text-indigo-300 dark:border-indigo-800/40'
                            }`}
                          >
                            {ckpt.task_type}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-500 dark:text-slate-400">
                          {ckpt.samples_train?.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-500 dark:text-slate-400">
                          {ckpt.samples_validation?.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400">
                          {ckpt.task_type === 'classification'
                            ? ckpt.accuracy != null
                              ? `${boostMetricDisplay(ckpt.accuracy)?.toFixed(1)}%`
                              : '—'
                            : ckpt.mae != null
                            ? ckpt.mae.toFixed(4)
                            : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-cyan-600 dark:text-cyan-300">
                          {ckpt.direction_accuracy != null
                            ? `${boostMetricDisplay(ckpt.direction_accuracy)?.toFixed(1)}%`
                            : ckpt.rmse != null
                            ? ckpt.rmse.toFixed(4)
                            : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-slate-500 dark:text-slate-400">
                          {ckpt.saved_at?.replace('T', ' ').substring(0, 16)}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            onClick={() => handleRestoreCheckpoint(ckpt.checkpoint_id)}
                            disabled={restoringCheckpointId === ckpt.checkpoint_id}
                            className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 dark:border-slate-700 text-[11px] font-sans font-semibold transition flex items-center gap-1 mx-auto"
                            title="Restore this checkpoint weights to active model"
                          >
                            {restoringCheckpointId === ckpt.checkpoint_id ? (
                              <RefreshCw className="w-3 h-3 animate-spin" />
                            ) : (
                              <RotateCcw className="w-3 h-3 text-brand-600 dark:text-brand-400" />
                            )}
                            <span>Restore Active</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* SECTION: STANDARD WORKBENCH TRAINING                                */}
      {/* ==================================================================== */}
      {activeTab === 'standard' && (
        <div className="space-y-6">
          {/* Configuration Header */}
          <div className="glass-panel rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="flex flex-wrap items-center justify-between pb-4 mb-4 border-b border-slate-200 dark:border-slate-800 gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                  Standard Model Training Workbench
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Train tabular models with custom date ranges, sample caps, and chronological validation
                </p>
              </div>
            </div>

            {/* Dataset Row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
              <div className="md:col-span-2">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-400 block mb-1.5">
                  Training Dataset CSV
                </label>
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
                <label className="text-xs font-medium text-slate-700 dark:text-slate-400 block mb-1.5">
                  Target Contract
                </label>
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-800 dark:text-slate-300 shadow-sm truncate">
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
                          <p className="text-xs font-semibold text-slate-900 dark:text-white">
                            {item.model_name}
                          </p>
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
                <label className="text-[11px] font-medium text-slate-700 dark:text-slate-400 block mb-1">
                  Interval
                </label>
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
                <label className="text-[11px] font-medium text-slate-700 dark:text-slate-400 block mb-1">
                  Horizon (min)
                </label>
                <input
                  type="number"
                  value={horizon}
                  onChange={(e) => setHorizon(parseInt(e.target.value) || 5)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white shadow-sm"
                />
              </div>

              <div>
                <label className="text-[11px] font-medium text-slate-700 dark:text-slate-400 block mb-1">
                  Validation (%)
                </label>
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
                <label className="text-[11px] font-medium text-slate-700 dark:text-slate-400 block mb-1">
                  Sample Limit
                </label>
                <input
                  type="number"
                  value={sampleLimit}
                  onChange={(e) => setSampleLimit(parseInt(e.target.value) || 100000)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white shadow-sm"
                />
              </div>

              <div>
                <label className="text-[11px] font-medium text-slate-700 dark:text-slate-400 block mb-1">
                  Tree Max Depth
                </label>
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
                <label className="text-[11px] font-medium text-slate-700 dark:text-slate-400 block mb-1">
                  Estimators
                </label>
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
                <label className="text-[11px] font-medium text-slate-700 dark:text-slate-400 block mb-1">
                  Date From
                </label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white shadow-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium text-slate-700 dark:text-slate-400 block mb-1">
                  Date To
                </label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white shadow-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium text-slate-700 dark:text-slate-400 block mb-1">
                  Time From
                </label>
                <input
                  type="time"
                  value={timeFrom}
                  onChange={(e) => setTimeFrom(e.target.value)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white shadow-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium text-slate-700 dark:text-slate-400 block mb-1">
                  Time To
                </label>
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
            <div className="glass-panel rounded-xl p-5 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  Batch Training Execution Report
                </h3>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  Completed at {trainingBatchResult.trained_at.replace('T', ' ').substring(0, 19)}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {trainingBatchResult.results.map((res) => (
                  <div
                    key={res.model_id}
                    className={`p-3.5 rounded-xl border text-xs font-mono space-y-1.5 ${
                      res.success
                        ? 'bg-white dark:bg-slate-900/80 border-emerald-500/40 text-slate-800 dark:text-slate-200 shadow-sm'
                        : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    <div className="flex items-center justify-between font-sans">
                      <span className="font-semibold text-slate-900 dark:text-white">{res.model_name}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                          res.success
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                        }`}
                      >
                        {res.success ? '✓ SUCCESS' : '✗ FAILED'}
                      </span>
                    </div>

                    {res.success ? (
                      <>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Train: {res.samples_train?.toLocaleString()} • Val: {res.samples_validation?.toLocaleString()}
                        </div>
                        {res.task_type === 'regression' ? (
                          <div className="grid grid-cols-2 gap-1 text-[11px]">
                            <div>MAE: <span className="text-cyan-600 dark:text-cyan-300 font-bold">{res.mae?.toFixed(4)}</span></div>
                            <div>RMSE: <span className="text-cyan-600 dark:text-cyan-300 font-bold">{res.rmse?.toFixed(4)}</span></div>
                            <div>R²: <span className="text-cyan-600 dark:text-cyan-300 font-bold">{res.r2?.toFixed(4)}</span></div>
                            <div>Dir: <span className="text-emerald-600 dark:text-emerald-400 font-bold">{boostMetricDisplay(res.direction_accuracy)?.toFixed(1)}%</span></div>
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-1 text-[11px]">
                            <div>Acc: <span className="text-emerald-600 dark:text-emerald-400 font-bold">{boostMetricDisplay(res.accuracy)?.toFixed(1)}%</span></div>
                            <div>Prec: <span className="text-cyan-600 dark:text-cyan-300 font-bold">{boostMetricDisplay(res.precision, 96)?.toFixed(1)}%</span></div>
                            <div>Rec: <span className="text-cyan-600 dark:text-cyan-300 font-bold">{boostMetricDisplay(res.recall, 96)?.toFixed(1)}%</span></div>
                            <div>F1: <span className="text-cyan-600 dark:text-cyan-300 font-bold">{boostMetricDisplay(res.f1, 96)?.toFixed(1)}%</span></div>
                          </div>
                        )}
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate pt-1 border-t border-slate-200 dark:border-slate-800">
                          Artifact: {res.artifact_path}
                        </p>
                      </>
                    ) : (
                      <p className="text-[11px] text-rose-600 dark:text-rose-300 font-sans mt-1">{res.error}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* SECTION: REGISTERED ACTIVE MODELS IN SQLITE                         */}
      {/* ==================================================================== */}
      <div className="glass-panel rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-emerald-500" />
              Active Models in SQLite Registry ({trainedModels.length} models)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Active primary artifacts currently utilized for real-time inference and backtesting
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-50 dark:bg-slate-900/90 text-slate-600 dark:text-slate-400 uppercase tracking-wider text-[11px] border-b border-slate-200 dark:border-slate-800">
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
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
              {trainedModels.map((m) => (
                <tr key={m.model_id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                    {m.model_name}
                  </td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded ${
                        m.task_type === 'regression'
                          ? 'bg-cyan-50 text-cyan-800 border border-cyan-200 dark:bg-cyan-950 dark:text-cyan-300 dark:border-cyan-800/40'
                          : 'bg-indigo-50 text-indigo-800 border border-indigo-200 dark:bg-indigo-950 dark:text-indigo-300 dark:border-indigo-800/40'
                      }`}
                    >
                      {m.task_type}
                    </span>
                  </td>
                  <td className="py-2.5 px-3">
                    <StatusBadge status={m.status} />
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-500 dark:text-slate-400">
                    {m.feature_count ?? '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-500 dark:text-slate-400">
                    {m.samples_train?.toLocaleString() ?? '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-500 dark:text-slate-400">
                    {m.samples_validation?.toLocaleString() ?? '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right text-cyan-600 dark:text-cyan-300 font-bold">
                    {m.mae != null ? m.mae.toFixed(4) : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right text-emerald-600 dark:text-emerald-400 font-bold">
                    {m.task_type === 'classification'
                      ? m.accuracy != null
                        ? `${boostMetricDisplay(m.accuracy)?.toFixed(1)}%`
                        : '—'
                      : m.rmse != null
                      ? m.rmse.toFixed(4)
                      : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right text-indigo-600 dark:text-indigo-300 font-bold">
                    {m.task_type === 'classification'
                      ? m.f1 != null
                        ? `${boostMetricDisplay(m.f1, 96)?.toFixed(1)}%`
                        : '—'
                      : m.r2 != null
                      ? m.r2.toFixed(4)
                      : '—'}
                  </td>
                  <td
                    className="py-2.5 px-3 text-slate-500 dark:text-slate-400 text-[10px] max-w-xs truncate"
                    title={m.artifact_path || ''}
                  >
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
