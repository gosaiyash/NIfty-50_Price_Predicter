from dataclasses import dataclass, field
from typing import Optional, Literal
from datetime import datetime

PredictionStatus = Literal["PENDING", "EVALUATED", "TARGET_UNAVAILABLE", "FAILED"]


@dataclass(frozen=True)
class ModelCapability:
    model_id: str
    model_name: str
    active: bool = True
    supported_intervals: tuple[str, ...] = ("1m",)
    supported_input_windows: tuple[int, ...] = (30,)
    supported_horizons: tuple[int, ...] = (5,)


@dataclass(frozen=True)
class LivePredictionRequest:
    symbol: str
    interval: str = "1m"
    input_window_minutes: int = 30
    prediction_horizon_minutes: int = 5
    model_id: str = "xgboost_regressor_v1"
    point_in_time: Optional[str] = None
    replay_period: Optional[str] = "7d"


@dataclass
class LivePredictionRecord:
    prediction_id: str
    request: LivePredictionRequest
    prediction_time: datetime
    target_time: datetime
    input_start: datetime
    input_end: datetime
    predicted_price: float
    predicted_direction: Optional[int] = None
    confidence: Optional[float] = None
    status: PredictionStatus = "PENDING"
    actual_price: Optional[float] = None
    price_error: Optional[float] = None
    price_error_pct: Optional[float] = None
    direction_correct: Optional[bool] = None
    evaluated_at: Optional[datetime] = None
    user_feedback_enabled: bool = False
    user_feedback: Optional[bool] = None
    user_feedback_actual_price: Optional[float] = None
    majority_anchor: Optional[str] = None
    ensemble_breakdown: Optional[list] = None
    notes: list[str] = field(default_factory=list)


class Phase8ValidationError(ValueError):
    pass
