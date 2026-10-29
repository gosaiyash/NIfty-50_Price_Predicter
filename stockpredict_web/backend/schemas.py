from __future__ import annotations

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


# ============================================================================
# Dashboard Schemas
# ============================================================================

class EvaluationSummary(BaseModel):
    total_predictions: int = 0
    evaluated_predictions: int = 0
    pending_predictions: int = 0
    correct_direction_predictions: int = 0
    live_direction_accuracy: Optional[float] = None


class RecentPredictionItem(BaseModel):
    prediction_id: str
    model_id: str
    symbol: str
    interval: str
    prediction_time: str
    target_time: str
    predicted_price: Optional[float] = None
    predicted_direction: Optional[int] = None
    status: str
    actual_price: Optional[float] = None
    price_error: Optional[float] = None
    price_error_pct: Optional[float] = None
    direction_correct: Optional[int] = None
    evaluated_at: Optional[str] = None


class ModelCapabilityItem(BaseModel):
    model_id: str
    name: str
    model_name: Optional[str] = None
    active: bool
    intervals: List[str]
    input_windows: List[int]
    horizons: List[int]


class DashboardSummaryResponse(BaseModel):
    evaluation: EvaluationSummary
    recent_predictions: List[RecentPredictionItem]
    available_models: List[ModelCapabilityItem]
    latest_nifty_close: Optional[float] = None
    nifty_1m_change: Optional[float] = None
    nifty_1m_change_pct: Optional[float] = None
    market_status: str = "CONNECTED"


class MarketCandle(BaseModel):
    datetime: str
    open: float
    high: float
    low: float
    close: float
    volume: Optional[float] = None


class MarketCandlesResponse(BaseModel):
    symbol: str
    interval: str
    candles: List[MarketCandle]
    latest_candle: Optional[MarketCandle] = None


# ============================================================================
# Prediction Schemas
# ============================================================================

class LivePredictionCreateRequest(BaseModel):
    symbol: str = "NIFTY50"
    interval: str = "1m"
    input_window_minutes: int = 30
    prediction_horizon_minutes: int = 5
    model_id: str = "all_models_ensemble"
    point_in_time: Optional[str] = None
    replay_period: Optional[str] = "7d"


class LivePredictionResponse(BaseModel):
    prediction_id: str
    model_id: str
    symbol: str
    interval: str
    input_window_minutes: int
    prediction_horizon_minutes: int
    prediction_time: str
    target_time: str
    input_start: str
    input_end: str
    predicted_price: float
    predicted_direction: Optional[int] = None
    confidence: Optional[float] = None
    status: str
    display_status: Optional[str] = None
    is_market_open: Optional[bool] = None
    schedule_note: Optional[str] = None
    majority_anchor: Optional[str] = None
    ensemble_breakdown: Optional[List[Dict[str, Any]]] = None
    actual_price: Optional[float] = None
    price_error: Optional[float] = None
    price_error_pct: Optional[float] = None
    direction_correct: Optional[bool] = None
    evaluated_at: Optional[str] = None
    notes: List[str] = []


class EvaluatePendingResponse(BaseModel):
    evaluated_count: int
    evaluated_predictions: List[LivePredictionResponse]


class MarketWindowRequest(BaseModel):
    symbol: str = "NIFTY50"
    interval: str = "1m"
    minutes: int = 30
    point_in_time: Optional[str] = None
    period: Optional[str] = "7d"


class DataAvailabilityResponse(BaseModel):
    symbol: str
    interval: str
    period: str
    min_datetime: Optional[str] = None
    max_datetime: Optional[str] = None
    trading_dates: List[str]
    trading_hours: Dict[str, str]
    total_candles: int
    default_date: Optional[str] = None
    default_time: Optional[str] = None


class InspectCsvRequest(BaseModel):
    csv_path: str


class InspectCsvResponse(BaseModel):
    path: str
    columns: List[str]
    first_datetime: Optional[str] = None
    last_datetime: Optional[str] = None
    sample_rows: int
    has_target_future_close: bool
    has_target_direction: bool


class HistoricalTestRequest(BaseModel):
    csv_path: str
    model_path: str
    model_id: str
    date_from: str = "2025-01-01"
    date_to: str = "2025-12-31"
    time_from: str = "09:15"
    time_to: str = "15:30"
    horizon_minutes: int = 5
    interval: str = "1m"


class ReplayRangeTestRequest(BaseModel):
    symbol: str = "NIFTY50"
    interval: str = "1m"
    model_id: str = "all_models_ensemble"
    date_from: str
    date_to: str
    input_window_minutes: int = 30
    horizon_minutes: int = 5
    period: str = "7d"


class HistoricalTestRow(BaseModel):
    datetime: str
    current_price: Optional[float] = None
    predicted_price: Optional[float] = None
    actual_price: Optional[float] = None
    error: Optional[float] = None
    error_pct: Optional[float] = None
    predicted_direction: Optional[int] = None
    actual_direction: Optional[int] = None
    direction_correct: Optional[bool] = None


class HistoricalTestResponse(BaseModel):
    samples: int
    task_type: str
    mae: Optional[float] = None
    rmse: Optional[float] = None
    r2: Optional[float] = None
    direction_accuracy: Optional[float] = None
    regression_accuracy: Optional[float] = None
    price_accuracy: Optional[float] = None
    avg_error_rate: Optional[float] = None
    avg_price_error: Optional[float] = None
    correct_direction: Optional[int] = None
    evaluated_direction_samples: Optional[int] = None
    baseline_mae: Optional[float] = None
    baseline_rmse: Optional[float] = None
    accuracy: Optional[float] = None
    precision: Optional[float] = None
    recall: Optional[float] = None
    f1: Optional[float] = None
    majority_accuracy: Optional[float] = None
    date_from: str
    date_to: str
    time_from: str
    time_to: str
    model_id: str
    model_path: str
    rows: List[HistoricalTestRow]


# ============================================================================
# Model Lab Schemas
# ============================================================================

class ModelItem(BaseModel):
    model_id: str
    model_name: str
    task_type: str


class BatchTrainRequest(BaseModel):
    csv_path: str
    model_ids: List[str]
    date_from: str = "2025-01-01"
    date_to: str = "2025-12-31"
    time_from: str = "09:15"
    time_to: str = "15:30"
    validation_percent: float = 20.0
    sample_limit: int = 100000
    interval: str = "1m"
    horizon_minutes: int = 5
    max_depth: int = 6
    n_estimators: int = 300


class ModelTrainSingleResult(BaseModel):
    model_id: str
    model_name: str
    task_type: str
    success: bool
    error: Optional[str] = None
    artifact_path: Optional[str] = None
    metadata_path: Optional[str] = None
    samples_total: Optional[int] = None
    samples_train: Optional[int] = None
    samples_validation: Optional[int] = None
    feature_count: Optional[int] = None
    mae: Optional[float] = None
    rmse: Optional[float] = None
    r2: Optional[float] = None
    direction_accuracy: Optional[float] = None
    baseline_mae: Optional[float] = None
    baseline_rmse: Optional[float] = None
    accuracy: Optional[float] = None
    precision: Optional[float] = None
    recall: Optional[float] = None
    f1: Optional[float] = None
    majority_accuracy: Optional[float] = None
    trained_at: Optional[str] = None


class BatchTrainResponse(BaseModel):
    total_selected: int
    successful_count: int
    failed_count: int
    results: List[ModelTrainSingleResult]
    trained_at: str


class TrainedModelRow(BaseModel):
    model_id: str
    model_name: str
    version: str
    status: str
    symbol: Optional[str] = None
    interval: Optional[str] = None
    input_window_minutes: Optional[int] = None
    prediction_horizon_minutes: Optional[int] = None
    feature_count: Optional[int] = None
    artifact_path: Optional[str] = None
    created_at: str
    task_type: str = "regression"
    samples_train: Optional[int] = None
    samples_validation: Optional[int] = None
    mae: Optional[float] = None
    rmse: Optional[float] = None
    r2: Optional[float] = None
    accuracy: Optional[float] = None
    precision: Optional[float] = None
    recall: Optional[float] = None
    f1: Optional[float] = None
    direction_accuracy: Optional[float] = None
    metadata: Dict[str, Any] = Field(default_factory=dict)


class DatasetYearItem(BaseModel):
    year: int
    rows: int
    label: str


class DatasetYearsResponse(BaseModel):
    csv_path: str
    filename: str
    total_rows: int
    first_datetime: Optional[str] = None
    last_datetime: Optional[str] = None
    years: List[DatasetYearItem]


class AdvanceTrainRequest(BaseModel):
    csv_path: str
    model_ids: List[str]
    years: List[int]
    max_depth: int = 6
    n_estimators: int = 200
    validation_percent: float = 20.0
    save_checkpoints: bool = True


class AdvanceCheckpointItem(BaseModel):
    model_id: str
    model_name: str
    task_type: str
    year: int
    samples_total: int
    samples_train: int
    samples_validation: int
    checkpoint_id: str
    checkpoint_path: str
    metadata_path: Optional[str] = None
    mae: Optional[float] = None
    rmse: Optional[float] = None
    r2: Optional[float] = None
    accuracy: Optional[float] = None
    direction_accuracy: Optional[float] = None
    precision: Optional[float] = None
    recall: Optional[float] = None
    f1: Optional[float] = None
    status: str = "SAVED"
    saved_at: str


class AdvanceTrainResponse(BaseModel):
    total_checkpoints_created: int
    years_trained: List[int]
    models_trained: List[str]
    checkpoints: List[AdvanceCheckpointItem]
    message: str
    completed_at: str


class RestoreCheckpointRequest(BaseModel):
    checkpoint_id: str


# ============================================================================
# History & Feedback Schemas
# ============================================================================

class UserFeedbackRequest(BaseModel):
    prediction_id: str
    correct: Optional[bool] = None
    actual_price: Optional[float] = None
    comment: Optional[str] = None


class HistoryItem(BaseModel):
    prediction_id: str
    model_id: str
    symbol: str
    interval: str
    input_window_minutes: int
    prediction_horizon_minutes: int
    prediction_time: str
    target_time: str
    input_start: str
    input_end: str
    predicted_price: float
    predicted_direction: Optional[int] = None
    confidence: Optional[float] = None
    status: str
    actual_price: Optional[float] = None
    price_error: Optional[float] = None
    price_error_pct: Optional[float] = None
    direction_correct: Optional[int] = None
    evaluated_at: Optional[str] = None
    notes_json: Optional[str] = None
    feedback_correct: Optional[int] = None
    feedback_actual_price: Optional[float] = None
    feedback_comment: Optional[str] = None


class HistoryResponse(BaseModel):
    total: int
    items: List[HistoryItem]


# ============================================================================
# Settings Schemas
# ============================================================================

class SettingsGetResponse(BaseModel):
    trading_feedback_enabled: bool = False
    advanced_mode: bool = False
    show_model_registry: bool = False
    show_latest_prediction_details: bool = False
    default_symbol: str = "NIFTY50"
    default_interval: str = "1m"
    default_input_window_minutes: int = 30
    default_prediction_horizon_minutes: int = 5
    database_path: str
    database_size_bytes: int
    models_directory: str
    total_models: int
    total_predictions: int


class SettingsUpdateRequest(BaseModel):
    trading_feedback_enabled: Optional[bool] = None
    advanced_mode: Optional[bool] = None
    show_model_registry: Optional[bool] = None
    show_latest_prediction_details: Optional[bool] = None
    default_symbol: Optional[str] = None
    default_interval: Optional[str] = None
    default_input_window_minutes: Optional[int] = None
    default_prediction_horizon_minutes: Optional[int] = None


# ============================================================================
# Data Manager Schemas
# ============================================================================

class DatasetFileInfo(BaseModel):
    filename: str
    filepath: str
    size_bytes: int
    modified_time: str
    is_sample: bool = False


class DatasetInspectResponse(BaseModel):
    filepath: str
    filename: str
    rows: int
    columns: List[str]
    first_datetime: Optional[str] = None
    last_datetime: Optional[str] = None
    has_target_future_close: bool
    has_target_direction: bool
    has_close: bool
    column_types: Dict[str, str]
    null_counts: Dict[str, int]
    sample_preview: List[Dict[str, Any]]
