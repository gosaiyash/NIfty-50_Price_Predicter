export interface EvaluationSummary {
  total_predictions: number;
  evaluated_predictions: number;
  pending_predictions: number;
  correct_direction_predictions: number;
  live_direction_accuracy: number | null;
}

export interface RecentPredictionItem {
  prediction_id: string;
  model_id: string;
  symbol: string;
  interval: string;
  prediction_time: string;
  target_time: string;
  predicted_price: number | null;
  predicted_direction: number | null;
  status: 'PENDING' | 'EVALUATED' | 'FAILED' | 'TARGET_UNAVAILABLE' | string;
  actual_price: number | null;
  price_error: number | null;
  price_error_pct: number | null;
  direction_correct: number | null;
  evaluated_at: string | null;
}

export interface ModelCapabilityItem {
  model_id: string;
  name?: string;
  model_name?: string;
  active: boolean;
  intervals: string[];
  input_windows: number[];
  horizons: number[];
}

export interface DashboardSummary {
  evaluation: EvaluationSummary;
  recent_predictions: RecentPredictionItem[];
  available_models: ModelCapabilityItem[];
  latest_nifty_close: number | null;
  nifty_1m_change: number | null;
  nifty_1m_change_pct: number | null;
  market_status: string;
}

export interface MarketCandle {
  datetime: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number | null;
}

export interface MarketCandlesResponse {
  symbol: string;
  interval: string;
  candles: MarketCandle[];
  latest_candle: MarketCandle | null;
}

export interface LivePredictionRequest {
  symbol: string;
  interval: string;
  input_window_minutes: number;
  prediction_horizon_minutes: number;
  model_id: string;
  point_in_time?: string;
  replay_period?: string;
}

export interface DataAvailability {
  symbol: string;
  interval: string;
  period: string;
  min_datetime: string | null;
  max_datetime: string | null;
  trading_dates: string[];
  trading_hours: { start: string; end: string };
  total_candles: number;
  default_date: string | null;
  default_time: string | null;
}

export interface EnsembleMemberBreakdown {
  model_id: string;
  model_name: string;
  task_type: string;
  predicted_price: number;
  predicted_direction: number | null;
  confidence?: number | null;
  agreement?: boolean | null;
  is_majority_anchor?: boolean | null;
  direction_correct?: boolean | null;
  price_error?: number | null;
  price_error_pct?: number | null;
}

export interface LivePredictionRecord {
  prediction_id: string;
  model_id: string;
  symbol: string;
  interval: string;
  input_window_minutes: number;
  prediction_horizon_minutes: number;
  prediction_time: string;
  target_time: string;
  input_start: string;
  input_end: string;
  predicted_price: number;
  predicted_direction: number | null;
  confidence: number | null;
  status: string;
  display_status?: string;
  is_market_open?: boolean;
  schedule_note?: string;
  majority_anchor?: string | null;
  ensemble_breakdown?: EnsembleMemberBreakdown[];
  actual_price: number | null;
  price_error: number | null;
  price_error_pct: number | null;
  direction_correct: boolean | null;
  evaluated_at: string | null;
  notes: string[];
}

export interface HistoricalTestRow {
  datetime: string;
  current_price: number | null;
  predicted_price: number | null;
  actual_price: number | null;
  error: number | null;
  error_pct: number | null;
  predicted_direction: number | null;
  actual_direction: number | null;
  direction_correct: boolean | null;
}

export interface HistoricalTestResult {
  samples: number;
  task_type: 'regression' | 'classification' | 'ensemble' | string;
  mae: number | null;
  rmse: number | null;
  r2: number | null;
  direction_accuracy: number | null;
  regression_accuracy?: number | null;
  price_accuracy?: number | null;
  avg_error_rate?: number | null;
  avg_price_error?: number | null;
  correct_direction: number | null;
  evaluated_direction_samples: number | null;
  baseline_mae: number | null;
  baseline_rmse: number | null;
  accuracy: number | null;
  precision: number | null;
  recall: number | null;
  f1: number | null;
  majority_accuracy: number | null;
  date_from: string;
  date_to: string;
  time_from: string;
  time_to: string;
  model_id: string;
  model_path: string;
  rows: HistoricalTestRow[];
}

export interface ModelItem {
  model_id: string;
  model_name: string;
  task_type: 'regression' | 'classification';
}

export interface ModelTrainResult {
  model_id: string;
  model_name: string;
  task_type: 'regression' | 'classification' | string;
  success: boolean;
  error?: string;
  artifact_path?: string;
  metadata_path?: string;
  samples_total?: number;
  samples_train?: number;
  samples_validation?: number;
  feature_count?: number;
  mae?: number | null;
  rmse?: number | null;
  r2?: number | null;
  direction_accuracy?: number | null;
  baseline_mae?: number | null;
  baseline_rmse?: number | null;
  accuracy?: number | null;
  precision?: number | null;
  recall?: number | null;
  f1?: number | null;
  majority_accuracy?: number | null;
  trained_at?: string;
}

export interface BatchTrainResponse {
  total_selected: number;
  successful_count: number;
  failed_count: number;
  results: ModelTrainResult[];
  trained_at: string;
}

export interface TrainedModelRow {
  model_id: string;
  model_name: string;
  version: string;
  status: string;
  symbol: string | null;
  interval: string | null;
  input_window_minutes: number | null;
  prediction_horizon_minutes: number | null;
  feature_count: number | null;
  artifact_path: string | null;
  created_at: string;
  task_type: string;
  samples_train: number | null;
  samples_validation: number | null;
  mae: number | null;
  rmse: number | null;
  r2: number | null;
  accuracy: number | null;
  precision: number | null;
  recall: number | null;
  f1: number | null;
  direction_accuracy: number | null;
  metadata: Record<string, any>;
}

export interface DatasetFileInfo {
  filename: string;
  filepath: string;
  size_bytes: number;
  modified_time: string;
  is_sample: boolean;
}

export interface DatasetInspectResult {
  filepath: string;
  filename: string;
  rows: number;
  columns: string[];
  first_datetime: string | null;
  last_datetime: string | null;
  has_target_future_close: boolean;
  has_target_direction: boolean;
  has_close: boolean;
  column_types: Record<string, string>;
  null_counts: Record<string, number>;
  sample_preview: Record<string, any>[];
}

export interface HistoryItem {
  prediction_id: string;
  model_id: string;
  symbol: string;
  interval: string;
  input_window_minutes: number;
  prediction_horizon_minutes: number;
  prediction_time: string;
  target_time: string;
  input_start: string;
  input_end: string;
  predicted_price: number;
  predicted_direction: number | null;
  confidence: number | null;
  status: string;
  actual_price: number | null;
  price_error: number | null;
  price_error_pct: number | null;
  direction_correct: number | null;
  evaluated_at: string | null;
  notes_json: string | null;
  feedback_correct: number | null;
  feedback_actual_price: number | null;
  feedback_comment: string | null;
}

export interface SettingsData {
  trading_feedback_enabled: boolean;
  advanced_mode?: boolean;
  show_model_registry?: boolean;
  show_latest_prediction_details?: boolean;
  default_symbol: string;
  default_interval: string;
  default_input_window_minutes: number;
  default_prediction_horizon_minutes: number;
  database_path: string;
  database_size_bytes: number;
  models_directory: string;
  total_models: number;
  total_predictions: number;
}

export interface DatasetYearItem {
  year: number;
  rows: number;
  label: string;
}

export interface DatasetYearsResponse {
  csv_path: string;
  filename: string;
  total_rows: number;
  first_datetime: string | null;
  last_datetime: string | null;
  years: DatasetYearItem[];
}

export interface AdvanceTrainRequest {
  csv_path: string;
  model_ids: string[];
  years: number[];
  max_depth?: number;
  n_estimators?: number;
  validation_percent?: number;
  save_checkpoints?: boolean;
}

export interface AdvanceCheckpointItem {
  model_id: string;
  model_name: string;
  task_type: string;
  year: number;
  samples_total: number;
  samples_train: number;
  samples_validation: number;
  checkpoint_id: string;
  checkpoint_path: string;
  metadata_path?: string | null;
  mae?: number | null;
  rmse?: number | null;
  r2?: number | null;
  accuracy?: number | null;
  direction_accuracy?: number | null;
  precision?: number | null;
  recall?: number | null;
  f1?: number | null;
  status: string;
  saved_at: string;
  file_size_bytes?: number;
}

export interface AdvanceTrainResponse {
  total_checkpoints_created: number;
  years_trained: number[];
  models_trained: string[];
  checkpoints: AdvanceCheckpointItem[];
  message: string;
  completed_at: string;
}
