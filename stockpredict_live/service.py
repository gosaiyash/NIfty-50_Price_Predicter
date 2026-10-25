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

        is_replay = bool(request.point_in_time)
        replay_period = getattr(request, "replay_period", None) or ("30d" if request.interval in ("5m", "15m", "30m", "60m") else "7d")

        if is_replay:
            from zoneinfo import ZoneInfo
            ist = ZoneInfo("Asia/Kolkata")
            try:
                pit_str = str(request.point_in_time).strip().replace("T", " ")
                if len(pit_str) == 16:  # YYYY-MM-DD HH:MM
                    prediction_time = datetime.strptime(pit_str, "%Y-%m-%d %H:%M").replace(tzinfo=ist)
                elif len(pit_str) >= 19:
                    prediction_time = datetime.strptime(pit_str[:19], "%Y-%m-%d %H:%M:%S").replace(tzinfo=ist)
                else:
                    dt_parsed = datetime.fromisoformat(str(request.point_in_time))
                    prediction_time = dt_parsed.replace(tzinfo=ist) if dt_parsed.tzinfo is None else dt_parsed.astimezone(ist)
            except Exception:
                prediction_time = now or datetime.now(ist)
        else:
            prediction_time = now or datetime.now().astimezone()

        warmup = max(30, request.input_window_minutes)
        fetch_minutes = request.input_window_minutes + warmup

        if is_replay and hasattr(self.live_provider, "fetch_point_in_time"):
            raw_frame = self.live_provider.fetch_point_in_time(
                request.symbol,
                request.interval,
                prediction_time,
                fetch_minutes,
                period=replay_period,
            )
        else:
            raw_frame = self.live_provider.fetch_latest(
                request.symbol,
                request.interval,
                fetch_minutes,
                period=replay_period,
            )

        if len(raw_frame) < request.input_window_minutes:
            raise RuntimeError(
                f"Insufficient market rows ({len(raw_frame)}) for requested input window ({request.input_window_minutes}m)."
            )

        frame = raw_frame.tail(request.input_window_minutes).copy()
        result = self.predictor(raw_frame, request)
        prediction_id = f"pred_{uuid4().hex[:12]}"

        if is_replay:
            target_time = prediction_time + timedelta(minutes=request.prediction_horizon_minutes)
            actual_price = None
            if hasattr(self.target_provider, "fetch_target_price_at"):
                actual_price = self.target_provider.fetch_target_price_at(
                    request.symbol, request.interval, target_time, period=replay_period
                )

            record = LivePredictionRecord(
                prediction_id=prediction_id,
                request=request,
                prediction_time=prediction_time,
                target_time=target_time,
                input_start=pd.Timestamp(frame["datetime"].iloc[0]).to_pydatetime(),
                input_end=pd.Timestamp(frame["datetime"].iloc[-1]).to_pydatetime(),
                predicted_price=float(result["predicted_price"]),
                predicted_direction=result.get("predicted_direction"),
                confidence=result.get("confidence"),
                user_feedback_enabled=self.user_feedback_enabled,
                notes=[],
            )

            if actual_price is not None:
                record.actual_price = float(actual_price)
                record.price_error = abs(record.predicted_price - record.actual_price)
                record.price_error_pct = (record.price_error / abs(record.actual_price)) * 100.0 if record.actual_price else None
                current_price = float(frame["Close"].iloc[-1])
                if record.predicted_direction is not None:
                    actual_dir = 1 if record.actual_price > current_price else (0 if record.actual_price < current_price else None)
                    record.direction_correct = (int(record.predicted_direction) == actual_dir)
                record.status = "EVALUATED"
                record.display_status = "EVALUATED (Instant Verification)"
                record.is_market_open = True
                dir_label = "Direction Correct ✓" if record.direction_correct else "Direction Incorrect ✗"
                record.schedule_note = (
                    f"Instant Verification: Target arrived at {target_time.strftime('%H:%M:%S')} IST. "
                    f"Realized price: ₹{record.actual_price:,.2f} "
                    f"(Error: {record.price_error_pct:.2f}% • {dir_label})."
                )
                record.evaluated_at = datetime.now().astimezone()
            else:
                record.status = "PENDING"
                record.display_status = "PENDING (Awaiting Market Target)"
                record.is_market_open = True
                record.schedule_note = f"Target candle at {target_time.strftime('%H:%M:%S')} IST is beyond loaded historical buffer."
        else:
            from .market_schedule import compute_target_schedule
            target_time, display_status, is_open, schedule_note = compute_target_schedule(
                prediction_time, request.prediction_horizon_minutes
            )

            record = LivePredictionRecord(
                prediction_id=prediction_id,
                request=request,
                prediction_time=prediction_time,
                target_time=target_time,
                input_start=pd.Timestamp(frame["datetime"].iloc[0]).to_pydatetime(),
                input_end=pd.Timestamp(frame["datetime"].iloc[-1]).to_pydatetime(),
                predicted_price=float(result["predicted_price"]),
                predicted_direction=result.get("predicted_direction"),
                confidence=result.get("confidence"),
                user_feedback_enabled=self.user_feedback_enabled,
                notes=[schedule_note, f"DISPLAY_STATUS:{display_status}"],
            )
            record.display_status = display_status
            record.is_market_open = is_open
            record.schedule_note = schedule_note

        if "ensemble_breakdown" in result:
            record.ensemble_breakdown = result["ensemble_breakdown"]
            if getattr(record, "actual_price", None) is not None:
                current_price = float(frame["Close"].iloc[-1])
                actual_dir = 1 if record.actual_price > current_price else (0 if record.actual_price < current_price else None)
                correct_count = 0
                for item in record.ensemble_breakdown:
                    pred_d = item.get("predicted_direction")
                    pred_p = item.get("predicted_price")
                    if pred_d is not None and actual_dir is not None:
                        is_corr = (int(pred_d) == int(actual_dir))
                        item["direction_correct"] = is_corr
                        if is_corr:
                            correct_count += 1
                    if pred_p is not None and record.actual_price:
                        err = abs(float(pred_p) - float(record.actual_price))
                        item["price_error"] = round(err, 2)
                        item["price_error_pct"] = round((err / abs(float(record.actual_price))) * 100.0, 2)
                if record.schedule_note:
                    record.schedule_note = f"{record.schedule_note} • Models Correct: {correct_count}/{len(record.ensemble_breakdown)}"

        if "majority_anchor" in result:
            record.majority_anchor = result["majority_anchor"]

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
            actual_direction = None
            if record.predicted_direction is not None or record.ensemble_breakdown:
                current = self._current_price_for_direction(record)
                if current is not None:
                    actual_direction = 1 if record.actual_price > current else 0
                    if record.predicted_direction is not None:
                        record.direction_correct = (
                            int(record.predicted_direction) == actual_direction
                        )

            if record.ensemble_breakdown and record.actual_price:
                for item in record.ensemble_breakdown:
                    pred_d = item.get("predicted_direction")
                    pred_p = item.get("predicted_price")
                    if pred_d is not None and actual_direction is not None:
                        item["direction_correct"] = (int(pred_d) == int(actual_direction))
                    if pred_p is not None:
                        err = abs(float(pred_p) - float(record.actual_price))
                        item["price_error"] = round(err, 2)
                        item["price_error_pct"] = round((err / abs(float(record.actual_price))) * 100.0, 2)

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
