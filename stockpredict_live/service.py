from __future__ import annotations
from datetime import datetime, timedelta
from uuid import uuid4
from typing import Callable, Optional
import pandas as pd

from .contracts import LivePredictionRecord, LivePredictionRequest
from .registry import validate_request


Predictor = Callable[[pd.DataFrame, LivePredictionRequest], dict]


class InMemoryPredictionStore:
    def __init__(self) -> None:
        self.records: dict[str, LivePredictionRecord] = {}

    def save(self, record: LivePredictionRecord) -> None:
        self.records[record.prediction_id] = record

    def get(self, prediction_id: str) -> LivePredictionRecord:
        return self.records[prediction_id]

    def pending(self) -> list[LivePredictionRecord]:
        return [r for r in self.records.values() if r.status == "PENDING"]


class LivePredictionService:
    def __init__(
        self,
        live_provider,
        target_provider,
        predictor: Predictor,
        store: Optional[InMemoryPredictionStore] = None,
        data_delay_buffer_seconds: int = 60,
        user_feedback_enabled: bool = False,
    ) -> None:
        self.live_provider = live_provider
        self.target_provider = target_provider
        self.predictor = predictor
        self.store = store or InMemoryPredictionStore()
        self.data_delay_buffer_seconds = data_delay_buffer_seconds
        self.user_feedback_enabled = user_feedback_enabled

    def create_prediction(self, request: LivePredictionRequest, now: Optional[datetime] = None):
        validate_request(request)
        now = now or datetime.now().astimezone()

        # The default StockPredict feature contract contains 30-period features.
        # Fetch warm-up candles in addition to the user-visible 30-minute model
        # window so the latest feature row has valid rolling values.
        warmup = max(30, request.input_window_minutes)
        fetch_minutes = request.input_window_minutes + warmup
        raw_frame = self.live_provider.fetch_latest(
            request.symbol,
            request.interval,
            fetch_minutes,
        )
        if len(raw_frame) < request.input_window_minutes:
            raise RuntimeError("Insufficient market rows for requested input window.")

        frame = raw_frame.tail(request.input_window_minutes).copy()
        result = self.predictor(raw_frame, request)
        prediction_id = f"pred_{uuid4().hex[:12]}"
        target_time = now + timedelta(minutes=request.prediction_horizon_minutes)

        record = LivePredictionRecord(
            prediction_id=prediction_id,
            request=request,
            prediction_time=now,
            target_time=target_time,
            input_start=pd.Timestamp(frame["datetime"].iloc[0]).to_pydatetime(),
            input_end=pd.Timestamp(frame["datetime"].iloc[-1]).to_pydatetime(),
            predicted_price=float(result["predicted_price"]),
            predicted_direction=result.get("predicted_direction"),
            confidence=result.get("confidence"),
            user_feedback_enabled=self.user_feedback_enabled,
        )
        self.store.save(record)
        return record

    def evaluate_pending(self, now: Optional[datetime] = None):
        now = now or datetime.now().astimezone()
        evaluated = []

        for record in self.store.pending():
            ready_at = record.target_time + timedelta(
                seconds=self.data_delay_buffer_seconds
            )
            if now < ready_at:
                continue

            actual = self.target_provider.fetch_target_price(
                record.request.symbol,
                record.request.interval,
                record.target_time,
            )
            if actual is None:
                record.notes.append(
                    f"Target unavailable at {now.isoformat()}; retry later."
                )
                continue

            record.actual_price = float(actual)
            record.price_error = abs(record.predicted_price - record.actual_price)
            record.price_error_pct = (
                record.price_error / abs(record.actual_price) * 100
                if record.actual_price
                else None
            )
            if record.predicted_direction is not None:
                current = self._current_price_for_direction(record)
                if current is not None:
                    actual_direction = 1 if record.actual_price > current else 0
                    record.direction_correct = (
                        int(record.predicted_direction) == actual_direction
                    )

            record.status = "EVALUATED"
            record.evaluated_at = now
            evaluated.append(record)

        return evaluated

    def _current_price_for_direction(self, record):
        frame = self.live_provider.fetch_latest(
            record.request.symbol,
            record.request.interval,
            record.request.input_window_minutes,
        )
        if frame.empty:
            return None
        return float(frame["Close"].iloc[-1])

    def add_user_feedback(
        self,
        prediction_id: str,
        correct: Optional[bool] = None,
        actual_price: Optional[float] = None,
    ) -> None:
        record = self.store.get(prediction_id)
        if not record.user_feedback_enabled:
            raise RuntimeError("User feedback is disabled in settings.")
        record.user_feedback = correct
        record.user_feedback_actual_price = actual_price
