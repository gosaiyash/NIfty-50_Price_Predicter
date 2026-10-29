import {
  DashboardSummary,
  MarketCandlesResponse,
  LivePredictionRequest,
  LivePredictionRecord,
  DataAvailability,
  HistoricalTestResult,
  ModelItem,
  BatchTrainResponse,
  TrainedModelRow,
  DatasetFileInfo,
  DatasetInspectResult,
  HistoryItem,
  SettingsData,
  DatasetYearsResponse,
  AdvanceTrainRequest,
  AdvanceTrainResponse,
  AdvanceCheckpointItem,
} from '../types';

const API_BASE = '/api';

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE}${endpoint}`;
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorDetail = `HTTP ${response.status} ${response.statusText}`;
    try {
      const errorJson = await response.json();
      if (errorJson.detail) {
        errorDetail = typeof errorJson.detail === 'string' ? errorJson.detail : JSON.stringify(errorJson.detail);
      }
    } catch {
      // ignore
    }
    if (response.status === 405) {
      errorDetail = `${errorDetail} (${options.method || 'GET'} ${endpoint})`;
    }
    throw new Error(errorDetail);
  }

  return response.json();
}

export const api = {
  // Dashboard
  getDashboardSummary: () => request<DashboardSummary>('/dashboard/summary'),
  getMarketCandles: (symbol = 'NIFTY50', interval = '1m', minutes = 60) =>
    request<MarketCandlesResponse>(`/dashboard/market-candles?symbol=${symbol}&interval=${interval}&minutes=${minutes}`),

  // Prediction
  getPredictionModels: () =>
    request<{ live_models: any[]; historical_models: any[] }>('/prediction/models'),
  getDataAvailability: (symbol = 'NIFTY50', interval = '1m', period = '7d') =>
    request<DataAvailability>(`/prediction/availability?symbol=${symbol}&interval=${interval}&period=${period}`),
  getMarketWindow: (symbol = 'NIFTY50', interval = '1m', minutes = 30, point_in_time?: string, period?: string) =>
    request<{ candles: any[]; count: number; latest_datetime: string | null }>('/prediction/market-window', {
      method: 'POST',
      body: JSON.stringify({ symbol, interval, minutes, point_in_time, period }),
    }),
  createLivePrediction: (payload: LivePredictionRequest) =>
    request<LivePredictionRecord>('/prediction/live', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  evaluatePending: () =>
    request<{ evaluated_count: number; evaluated_predictions: LivePredictionRecord[] }>('/prediction/evaluate', {
      method: 'POST',
    }),
  inspectCsvForPrediction: (csv_path: string) =>
    request<{
      path: string;
      columns: string[];
      first_datetime: string | null;
      last_datetime: string | null;
      sample_rows: number;
      has_target_future_close: boolean;
      has_target_direction: boolean;
    }>('/prediction/inspect-csv', {
      method: 'POST',
      body: JSON.stringify({ csv_path }),
    }),
  runHistoricalTest: (payload: {
    csv_path: string;
    model_path: string;
    model_id: string;
    date_from: string;
    date_to: string;
    time_from: string;
    time_to: string;
    horizon_minutes: number;
    interval: string;
  }) =>
    request<HistoricalTestResult>('/prediction/historical-test', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  runReplayRangeTest: (payload: {
    symbol: string;
    interval: string;
    model_id: string;
    date_from: string;
    date_to: string;
    input_window_minutes: number;
    horizon_minutes: number;
    period: string;
  }) =>
    request<HistoricalTestResult>('/prediction/replay-range-test', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Model Lab
  getAvailableModels: () => request<ModelItem[]>('/model-lab/available'),
  getTrainedModels: () => request<TrainedModelRow[]>('/model-lab/trained'),
  inspectDatasetForTraining: (csv_path: string) =>
    request<{
      path: string;
      first_datetime: string;
      last_datetime: string;
      feature_count: number;
      target_ready_for_regression: boolean;
      target_ready_for_classification: boolean;
    }>('/model-lab/inspect-dataset', {
      method: 'POST',
      body: JSON.stringify({ csv_path }),
    }),
  trainBatchModels: (payload: {
    csv_path: string;
    model_ids: string[];
    date_from: string;
    date_to: string;
    time_from: string;
    time_to: string;
    validation_percent: number;
    sample_limit: number;
    interval: string;
    horizon_minutes: number;
    max_depth: number;
    n_estimators: number;
  }) =>
    request<BatchTrainResponse>('/model-lab/train-batch', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getDatasetYears: (csvPath: string) =>
    request<DatasetYearsResponse>(`/model-lab/dataset-years?csv_path=${encodeURIComponent(csvPath)}`),
  trainAdvanceModels: (payload: AdvanceTrainRequest) =>
    request<AdvanceTrainResponse>('/model-lab/train-advance', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listCheckpoints: () =>
    request<AdvanceCheckpointItem[]>('/model-lab/checkpoints'),
  restoreCheckpoint: (checkpointId: string) =>
    request<any>('/model-lab/restore-checkpoint', {
      method: 'POST',
      body: JSON.stringify({ checkpoint_id: checkpointId }),
    }),

  // Market Info
  getNiftyMarketInfo: () => request<any>('/market-info/nifty'),

  // Data Manager
  listDatasetFiles: () => request<DatasetFileInfo[]>('/data-manager/files'),
  uploadDatasetFile: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await fetch(`${API_BASE}/data-manager/upload`, {
      method: 'POST',
      body: formData,
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.detail || 'Upload failed');
    }
    return response.json() as Promise<DatasetFileInfo>;
  },
  inspectDatasetFile: (filepath: string) =>
    request<DatasetInspectResult>('/data-manager/inspect', {
      method: 'POST',
      body: JSON.stringify({ filepath }),
    }),
  generateSampleDataset: (rows = 500) =>
    request<DatasetFileInfo>(`/data-manager/generate-sample?rows=${rows}`, {
      method: 'POST',
    }),

  // History
  getHistory: (limit = 50, offset = 0, status = 'ALL', model_id = 'all') =>
    request<{ total: number; items: HistoryItem[] }>(
      `/history/predictions?limit=${limit}&offset=${offset}&status=${status}&model_id=${model_id}`
    ),
  clearHistory: () =>
    request<{ status: string; deleted_count: number }>('/history/predictions', { method: 'DELETE' }),
  submitFeedback: (payload: {
    prediction_id: string;
    correct?: boolean;
    actual_price?: number;
    comment?: string;
  }) =>
    request<{ status: string; prediction_id: string }>('/history/feedback', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Settings
  getSettings: () => request<SettingsData>('/settings'),
  updateSettings: (payload: Partial<SettingsData>) =>
    request<SettingsData>('/settings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
