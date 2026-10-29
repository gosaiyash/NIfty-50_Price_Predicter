import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Cpu,
  Play,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  CheckSquare,
  Square,
  RefreshCw,
  Database,
  Calendar,
  Sliders,
  History,
  RotateCcw,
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

export const ModelLabPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('mode') === 'advanced' ? 'advance' : 'standard';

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
      setStatusMessage('Dataset years loaded');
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
      ? 'Price estimate and direction'
      : hasCls
      ? 'Direction only'
      : hasReg
      ? 'Price estimate only'
      : 'Choose at least one model';

  // Calculate selected total rows in advance mode
  const totalSelectedRows = datasetYears?.years
    ? datasetYears.years
        .filter((y) => selectedYears.includes(y.year))
        .reduce((sum, y) => sum + y.rows, 0)
    : 0;

  return (
    <div className="space-y-6">
      <div role="status" aria-live="polite" className="sr-only">{statusMessage.replace(/^[^A-Za-z0-9]+/, '')}</div>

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


          {/* Main Advance Configuration Card */}
          <div className="space-y-4">
            {/* Step 1: Dataset CSV Selection */}
            <div className="glass-panel rounded-xl border border-slate-200 p-4 dark:border-slate-800">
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
            <div className="glass-panel rounded-xl border border-slate-200 p-4 dark:border-slate-800 space-y-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Step 2. Select training years
                  </h4>
                  <p className="mt-1 max-w-2xl text-xs text-slate-500 dark:text-slate-400">
                    Choose the years to include. Each selected year is trained separately and saved as a model checkpoint.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-1 text-xs text-slate-500 dark:text-slate-400"><strong className="text-slate-800 dark:text-slate-200">{selectedYears.length}</strong> of {datasetYears?.years?.length ?? 0} selected</span>
                  <button
                    onClick={selectAllYears}
                    className="rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Select all
                  </button>
                  <button
                    onClick={selectRecentYears}
                    className="rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Recent years
                  </button>
                  <button
                    onClick={() => setSelectedYears([])}
                    className="rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Clear selection
                  </button>
                </div>
              </div>

              {scanningYears ? (
                <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-500 font-mono">
                  <RefreshCw className="w-4 h-4 animate-spin text-brand-600" />
                  <span>Scanning dataset years and row partitions…</span>
                </div>
              ) : datasetYears?.years && datasetYears.years.length > 0 ? (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
                  {datasetYears.years.map((y) => {
                    const isSelected = selectedYears.includes(y.year);
                    return (
                      <button
                        type="button"
                        key={y.year}
                        onClick={() => toggleAdvanceYear(y.year)}
                        aria-pressed={isSelected}
                        className={`min-h-[72px] rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 ${
                          isSelected
                            ? 'border-brand-600 bg-brand-50/70 dark:border-brand-700 dark:bg-brand-950/20'
                            : 'border-slate-200 bg-white hover:border-slate-400 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950/30 dark:hover:border-slate-600 dark:hover:bg-slate-900'
                        }`}
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                            {y.year}
                          </span>
                          <span aria-hidden="true" className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${isSelected ? 'border-brand-600 bg-brand-600 dark:border-brand-500 dark:bg-brand-500' : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900'}`}>
                            {isSelected && <span className="h-1.5 w-1.5 rounded-sm bg-white" />}
                          </span>
                        </span>
                        <span className="mt-1.5 block text-xs tabular-nums text-slate-500 dark:text-slate-400">
                          {y.rows.toLocaleString()} rows
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="py-4 text-center text-xs text-slate-500">
                  No year breakdown detected yet. Click "Scan Years" above.
                </div>
              )}

              {/* Selected Years Summary Counter */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Training period <strong className="font-medium text-slate-800 dark:text-slate-200">{selectedYears.length ? `${Math.min(...selectedYears)}–${Math.max(...selectedYears)}` : 'Not selected'}</strong>
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Rows included:{' '}
                  <strong className="font-semibold tabular-nums text-slate-900 dark:text-white">
                    {totalSelectedRows.toLocaleString()}
                  </strong>{' '}
                </span>
              </div>
            </div>

            {/* Step 3: Hyperparameter Customization & Auto-Omitted Notice */}
            <div className="glass-panel rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                  <Sliders className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                  Step 3: Training parameters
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

            </div>

            {/* Step 4: Models to Train Selection */}
            <div className="glass-panel rounded-xl border border-slate-200 p-4 dark:border-slate-800 sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Step 4. Choose models</h4>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Choose which models to train for each output.</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500 dark:text-slate-400"><strong className="text-slate-800 dark:text-slate-200">{advanceModelIds.length}</strong> of {availableModels.length} selected</span>
                  <span className="mx-1 h-5 w-px bg-slate-200 dark:bg-slate-700" aria-hidden="true" />
                  <button
                    onClick={selectAllAdvanceModels}
                    className="rounded-md px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Select all
                  </button>
                  <button
                    onClick={clearAdvanceModels}
                    className="rounded-md px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {[
                  { task: 'regression', title: 'Price forecast', description: 'Estimate the future NIFTY 50 price.' },
                  { task: 'classification', title: 'Market direction', description: 'Estimate whether the market will move up or down.' },
                ].map((group) => {
                  const models = availableModels.filter((item) => item.task_type === group.task);
                  const selectedCount = models.filter((item) => advanceModelIds.includes(item.model_id)).length;
                  return (
                    <section key={group.task} className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950/50">
                      <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
                        <div>
                          <h5 className="text-sm font-semibold text-slate-800 dark:text-slate-100">{group.title}</h5>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{group.description}</p>
                        </div>
                        <span className="shrink-0 pt-0.5 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">{selectedCount}/{models.length}</span>
                      </div>
                      <div className="px-3">
                        {models.map((item) => {
                          const isChecked = advanceModelIds.includes(item.model_id);
                          return (
                            <button type="button" key={item.model_id} onClick={() => toggleAdvanceModel(item.model_id)} aria-pressed={isChecked}
                              className="flex w-full items-center gap-3 border-b border-slate-100 px-1 py-3 text-left last:border-0 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 dark:border-slate-800/70 dark:hover:bg-slate-900">
                              <span aria-hidden="true" className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${isChecked ? 'border-brand-600 bg-brand-600 dark:border-brand-500 dark:bg-brand-500' : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900'}`}>
                                {isChecked && <span className="h-1.5 w-1.5 rounded-sm bg-white" />}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className={`block text-sm font-medium ${isChecked ? 'text-slate-900 dark:text-white' : 'text-slate-700 dark:text-slate-300'}`}>{item.model_name}</span>
                                <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">{item.model_id}</span>
                              </span>
                              <span className={`shrink-0 text-[11px] font-medium ${isChecked ? 'text-brand-700 dark:text-brand-300' : 'text-slate-400 dark:text-slate-500'}`}>{isChecked ? 'Included' : 'Add'}</span>
                            </button>
                          );
                        })}
                        {models.length === 0 && <p className="px-1 py-4 text-xs text-slate-500 dark:text-slate-400">No models available for this output.</p>}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>

            {/* Launch Advance Chunk Training Button */}
            <div className="glass-panel flex flex-col sm:flex-row items-center justify-between rounded-xl border border-slate-200 p-4 dark:border-slate-800 gap-3">
              <button
                onClick={handleTrainAdvance}
                disabled={advanceLoading || selectedYears.length === 0 || advanceModelIds.length === 0}
                className="ml-auto w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-500/20 transition disabled:opacity-50 font-mono"
              >
                {advanceLoading ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Play className="w-4 h-4 stroke-[2.5]" />
                )}
                <span>
                  {advanceLoading
                    ? 'Training models and saving checkpoints…'
                    : `Launch training (${selectedYears.length} yr, ${advanceModelIds.length} models)`}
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
                        <div>Dir: <span className="text-emerald-600 dark:text-emerald-400 font-bold">{ckpt.direction_accuracy?.toFixed(1)}%</span></div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-1 text-[11px] bg-white dark:bg-slate-800/60 p-2 rounded border border-slate-200 dark:border-slate-700/60">
                        <div>Accuracy: <span className="text-emerald-600 dark:text-emerald-400 font-bold">{ckpt.accuracy?.toFixed(1)}%</span></div>
                        <div>Precision: <span className="text-cyan-600 dark:text-cyan-300 font-bold">{ckpt.precision?.toFixed(1)}%</span></div>
                        <div>Recall: <span className="text-cyan-600 dark:text-cyan-300 font-bold">{ckpt.recall?.toFixed(1)}%</span></div>
                        <div>F1: <span className="text-cyan-600 dark:text-cyan-300 font-bold">{ckpt.f1?.toFixed(1)}%</span></div>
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
          <details className="glass-panel group rounded-xl border border-slate-200 dark:border-slate-800">
            <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-5 py-4 marker:hidden">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Saved training runs
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{checkpointsList.length} saved checkpoints · open to review results or restore a model</p>
              </div>
              <span className="text-xs font-medium text-brand-700 dark:text-brand-300">View saved runs</span>
            </summary>
            <div className="space-y-4 border-t border-slate-200 p-5 dark:border-slate-800">
            <div className="flex justify-end">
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
                <span>Refresh</span>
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
                              ? `${ckpt.accuracy.toFixed(1)}%`
                              : '—'
                            : ckpt.mae != null
                            ? ckpt.mae.toFixed(4)
                            : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-cyan-600 dark:text-cyan-300">
                          {ckpt.direction_accuracy != null
                            ? `${ckpt.direction_accuracy.toFixed(1)}%`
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
          </details>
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
                  Train models
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Choose a dataset and models, set the training period, then start training.
                </p>
              </div>
            </div>

            {/* Dataset Row */}
            <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_auto] gap-4 mb-2">
              <div>
                <label className="text-xs font-medium text-slate-700 dark:text-slate-400 block mb-1.5">
                  1. Choose a dataset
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
                    {loading ? <span className="inline-flex items-center gap-2"><RefreshCw className="w-3.5 h-3.5 animate-spin" />Inspecting…</span> : 'Inspect'}
                  </button>
                </div>
              </div>

            </div>
            <p className="mb-5 text-[11px] text-slate-500 dark:text-slate-400">Choose a CSV file with historical prices and target columns.</p>

            {/* Model selection */}
            <section className="mb-5 rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/30 sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">2. Choose models</h4>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Choose the outputs you want to train. You can select multiple models.</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500 dark:text-slate-400"><strong className="text-slate-800 dark:text-slate-200">{selectedModelIds.length}</strong> of {availableModels.length} selected</span>
                  <span className="mx-1 h-5 w-px bg-slate-200 dark:bg-slate-700" aria-hidden="true" />
                  <button onClick={selectAll} className="rounded-md px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white">Select all</button>
                  <button onClick={clearSelection} className="rounded-md px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white">Clear</button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {[
                  { task: 'regression', title: 'Price forecast', description: 'Estimate the future NIFTY 50 price.' },
                  { task: 'classification', title: 'Market direction', description: 'Estimate whether the market will move up or down.' },
                ].map((group) => {
                  const models = availableModels.filter((item) => item.task_type === group.task);
                  const selectedCount = models.filter((item) => selectedModelIds.includes(item.model_id)).length;
                  return (
                    <div key={group.task} className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950/50">
                      <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
                        <div>
                          <h5 className="text-sm font-semibold text-slate-800 dark:text-slate-100">{group.title}</h5>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{group.description}</p>
                        </div>
                        <span className="shrink-0 pt-0.5 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">{selectedCount}/{models.length}</span>
                      </div>
                      <div className="px-3">
                        {models.map((item) => {
                          const isChecked = selectedModelIds.includes(item.model_id);
                          return (
                            <button type="button" key={item.model_id} onClick={() => toggleModel(item.model_id)} aria-pressed={isChecked}
                              className="flex w-full items-center gap-3 border-b border-slate-100 px-1 py-3 text-left last:border-0 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 dark:border-slate-800/70 dark:hover:bg-slate-900">
                              <span aria-hidden="true" className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${isChecked ? 'border-brand-600 bg-brand-600 dark:border-brand-500 dark:bg-brand-500' : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900'}`}>
                                {isChecked && <span className="h-1.5 w-1.5 rounded-sm bg-white" />}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className={`block text-sm font-medium ${isChecked ? 'text-slate-900 dark:text-white' : 'text-slate-700 dark:text-slate-300'}`}>{item.model_name}</span>
                                <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">{item.model_id}</span>
                              </span>
                              <span className={`shrink-0 text-[11px] font-medium ${isChecked ? 'text-brand-700 dark:text-brand-300' : 'text-slate-400 dark:text-slate-500'}`}>{isChecked ? 'Included' : 'Add'}</span>
                            </button>
                          );
                        })}
                        {models.length === 0 && <p className="px-1 py-4 text-xs text-slate-500 dark:text-slate-400">No models available for this output.</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <div className="mb-4 grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-[11px] font-medium text-slate-700 dark:text-slate-400 block mb-1">
                  Candle size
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
                  Predict after (minutes)
                </label>
                <input
                  type="number"
                  value={horizon}
                  onChange={(e) => setHorizon(parseInt(e.target.value) || 5)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white shadow-sm"
                />
              </div>

            </div>

            <details className="mb-5 rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/40">
              <summary className="cursor-pointer px-3.5 py-3 text-xs font-semibold text-slate-700 marker:text-slate-400 dark:text-slate-200">Advanced options</summary>
              <div className="grid grid-cols-1 gap-4 border-t border-slate-200 p-3.5 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800">
              <div>
                <label className="text-[11px] font-medium text-slate-700 dark:text-slate-400 block mb-1">
                  Validation data (%)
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
                  Maximum training rows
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
                  Maximum tree depth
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
                  Number of trees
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
            </details>

            {/* Date and Time Row */}
            <div className="mb-3">
              <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-100">3. Set the training period</h4>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Choose which dates and market hours to include.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
              <div>
                <label className="text-[11px] font-medium text-slate-700 dark:text-slate-400 block mb-1">
                  Start date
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
                  End date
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
                  Start time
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
                  End time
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
                Models train one at a time to keep resource use steady.
              </p>
              <button
                onClick={handleTrainBatch}
                disabled={loading || selectedModelIds.length === 0}
                className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold shadow-md glow-brand transition disabled:opacity-50"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                <span>{loading ? `Training ${selectedModelIds.length} ${selectedModelIds.length === 1 ? 'model' : 'models'}…` : `Train ${selectedModelIds.length} ${selectedModelIds.length === 1 ? 'model' : 'models'}`}</span>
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
                            <div>Dir: <span className="text-emerald-600 dark:text-emerald-400 font-bold">{res.direction_accuracy?.toFixed(1)}%</span></div>
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-1 text-[11px]">
                            <div>Acc: <span className="text-emerald-600 dark:text-emerald-400 font-bold">{res.accuracy?.toFixed(1)}%</span></div>
                            <div>Prec: <span className="text-cyan-600 dark:text-cyan-300 font-bold">{res.precision?.toFixed(1)}%</span></div>
                            <div>Rec: <span className="text-cyan-600 dark:text-cyan-300 font-bold">{res.recall?.toFixed(1)}%</span></div>
                            <div>F1: <span className="text-cyan-600 dark:text-cyan-300 font-bold">{res.f1?.toFixed(1)}%</span></div>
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
      <details className="glass-panel group rounded-xl border border-slate-200 dark:border-slate-800">
        <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-5 py-4 marker:hidden">
          <span>
            <span className="block text-sm font-semibold text-slate-900 dark:text-white">Trained models</span>
            <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">Review model status, training data, and evaluation results.</span>
          </span>
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium tabular-nums text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">{trainedModels.length} {trainedModels.length === 1 ? 'model' : 'models'}</span>
        </summary>
        <div className="border-t border-slate-200 px-5 py-4 dark:border-slate-800">
        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full min-w-[1050px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-400">
              <tr>
                <th rowSpan={2} className="px-4 py-3 align-middle">Model</th>
                <th rowSpan={2} className="px-3 py-3 align-middle">Status</th>
                <th colSpan={3} className="border-l border-slate-200 px-3 py-2 text-center dark:border-slate-800">Training data</th>
                <th colSpan={3} className="border-l border-slate-200 px-3 py-2 text-center dark:border-slate-800">Evaluation</th>
                <th rowSpan={2} className="border-l border-slate-200 px-3 py-3 align-middle dark:border-slate-800">Model file</th>
              </tr>
              <tr className="border-t border-slate-200 dark:border-slate-800">
                <th className="border-l border-slate-200 px-3 py-2 text-right dark:border-slate-800">Features</th>
                <th className="px-3 py-2 text-right">Training rows</th>
                <th className="px-3 py-2 text-right">Validation rows</th>
                <th className="border-l border-slate-200 px-3 py-2 text-right dark:border-slate-800">MAE</th>
                <th className="px-3 py-2 text-right">RMSE / accuracy</th>
                <th className="px-3 py-2 text-right">F1 / R²</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
              {trainedModels.map((m) => (
                <tr key={m.model_id} className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/35">
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                    <span className="block">{m.model_name}</span>
                    <span className="mt-0.5 block text-[11px] font-normal text-slate-500 dark:text-slate-400">{m.task_type === 'classification' ? 'Market direction' : 'Price forecast'}</span>
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge status={m.status} />
                  </td>
                  <td className="border-l border-slate-100 px-3 py-3 text-right tabular-nums text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    {m.feature_count ?? '—'}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-500 dark:text-slate-400">
                    {m.samples_train?.toLocaleString() ?? '—'}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-500 dark:text-slate-400">
                    {m.samples_validation?.toLocaleString() ?? '—'}
                  </td>
                  <td className="border-l border-slate-100 px-3 py-3 text-right font-medium tabular-nums text-slate-700 dark:border-slate-800 dark:text-slate-200">
                    {m.mae != null ? m.mae.toFixed(4) : '—'}
                  </td>
                  <td className="px-3 py-3 text-right font-medium tabular-nums text-slate-700 dark:text-slate-200">
                    {m.task_type === 'classification'
                      ? m.accuracy != null
                        ? `${m.accuracy.toFixed(1)}%`
                        : '—'
                      : m.rmse != null
                      ? m.rmse.toFixed(4)
                      : '—'}
                  </td>
                  <td className="px-3 py-3 text-right font-medium tabular-nums text-slate-700 dark:text-slate-200">
                    {m.task_type === 'classification'
                      ? m.f1 != null
                        ? `${m.f1.toFixed(1)}%`
                        : '—'
                      : m.r2 != null
                      ? m.r2.toFixed(4)
                      : '—'}
                  </td>
                  <td
                    className="max-w-xs truncate border-l border-slate-100 px-3 py-3 font-mono text-[10px] text-slate-500 dark:border-slate-800 dark:text-slate-400"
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
      </details>
    </div>
  );
};
