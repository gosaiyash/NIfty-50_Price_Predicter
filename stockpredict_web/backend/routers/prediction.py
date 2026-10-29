from __future__ import annotations

import json
import logging
from datetime import datetime, time as dt_time
from pathlib import Path
from typing import Any, Dict, List
from fastapi import APIRouter, HTTPException

from stockpredict_live.contracts import LivePredictionRequest
from stockpredict_web.backend.service_layer import get_services
from stockpredict_web.backend.schemas import (
    LivePredictionCreateRequest,
    LivePredictionResponse,
    EvaluatePendingResponse,
    MarketWindowRequest,
    MarketCandle,
    DataAvailabilityResponse,
    InspectCsvRequest,
    InspectCsvResponse,
    HistoricalTestRequest,
    ReplayRangeTestRequest,
    HistoricalTestResponse,
    HistoricalTestRow,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/prediction", tags=["Prediction"])


def _format_record_response(record) -> LivePredictionResponse:
    target_time_val = getattr(record, "target_time", None)
    pred_time_val = getattr(record, "prediction_time", None)
    in_start_val = getattr(record, "input_start", None)
    in_end_val = getattr(record, "input_end", None)
    eval_time_val = getattr(record, "evaluated_at", None)

    display_status = getattr(record, "display_status", None)
    is_open = getattr(record, "is_market_open", None)
    schedule_note = getattr(record, "schedule_note", None)
    ensemble_breakdown = getattr(record, "ensemble_breakdown", None)

    notes = list(getattr(record, "notes", []))
    if not display_status:
        for n in notes:
            if isinstance(n, str) and n.startswith("DISPLAY_STATUS:"):
                display_status = n.split("DISPLAY_STATUS:", 1)[1]
                break

    return LivePredictionResponse(
        prediction_id=str(getattr(record, "prediction_id", "")),
        model_id=str(record.request.model_id),
        symbol=str(record.request.symbol),
        interval=str(record.request.interval),
        input_window_minutes=int(record.request.input_window_minutes),
        prediction_horizon_minutes=int(record.request.prediction_horizon_minutes),
        prediction_time=pred_time_val.isoformat() if hasattr(pred_time_val, "isoformat") else str(pred_time_val),
        target_time=target_time_val.isoformat() if hasattr(target_time_val, "isoformat") else str(target_time_val),
        input_start=in_start_val.isoformat() if hasattr(in_start_val, "isoformat") else str(in_start_val),
        input_end=in_end_val.isoformat() if hasattr(in_end_val, "isoformat") else str(in_end_val),
        predicted_price=float(getattr(record, "predicted_price", 0.0)),
        predicted_direction=getattr(record, "predicted_direction", None),
        confidence=getattr(record, "confidence", None),
        status=str(getattr(record, "status", "PENDING")),
        display_status=display_status or str(getattr(record, "status", "PENDING")),
        is_market_open=is_open,
        schedule_note=schedule_note,
        majority_anchor=getattr(record, "majority_anchor", None),
        ensemble_breakdown=ensemble_breakdown,
        actual_price=float(record.actual_price) if getattr(record, "actual_price", None) is not None else None,
        price_error=float(record.price_error) if getattr(record, "price_error", None) is not None else None,
        price_error_pct=float(record.price_error_pct) if getattr(record, "price_error_pct", None) is not None else None,
        direction_correct=bool(record.direction_correct) if getattr(record, "direction_correct", None) is not None else None,
        evaluated_at=eval_time_val.isoformat() if hasattr(eval_time_val, "isoformat") and eval_time_val else (str(eval_time_val) if eval_time_val else None),
        notes=notes,
    )


@router.get("/models")
def get_prediction_models():
    """List models available for Live prediction (restricted by live registry) and Historical/CSV testing (all registered models)."""
    services = get_services()
    
    # 1. Live models (only active models in live registry)
    live_models = []
    try:
        available = services.models.list_available_models()
        for item in available:
            if item.get("active", False):
                name_str = item.get("name") or item.get("model_name") or item["model_id"]
                live_models.append({
                    "model_id": item["model_id"],
                    "name": name_str,
                    "model_name": name_str,
                    "active": item["active"],
                    "intervals": item["intervals"],
                    "input_windows": item["input_windows"],
                    "horizons": item["horizons"],
                })
    except Exception as exc:
        logger.warning(f"Could not load live models: {exc}")

    # 2. Historical models (every trained model registered in SQLite)
    historical_models = []
    try:
        trained = services.models.list_trained_models()
        for row in trained:
            model_id = row.get("model_id")
            if not model_id:
                continue
            meta = {}
            try:
                meta = json.loads(row.get("metadata_json") or "{}")
            except Exception:
                pass
            m_name = row.get("model_name") or model_id
            if model_id == "all_models_ensemble":
                task_type = "ensemble"
                art_path = row.get("artifact_path") or meta.get("artifact_path") or "ensemble"
            else:
                task_type = meta.get("task_type") or ("classification" if "classifier" in str(model_id).lower() or "logistic" in str(model_id).lower() else "regression")
                art_path = row.get("artifact_path") or meta.get("artifact_path")
            historical_models.append({
                "model_id": model_id,
                "name": m_name,
                "model_name": m_name,
                "task_type": task_type,
                "artifact_path": art_path,
                "status": row.get("status", "ACTIVE"),
                "feature_count": row.get("feature_count"),
                "metadata": meta,
            })
        
        # Ensure all_models_ensemble is always present in historical test dropdown
        if not any(m["model_id"] == "all_models_ensemble" for m in historical_models):
            historical_models.insert(0, {
                "model_id": "all_models_ensemble",
                "name": "All Models Ensemble",
                "model_name": "All Models Ensemble",
                "task_type": "ensemble",
                "artifact_path": "ensemble",
                "status": "ACTIVE",
                "feature_count": None,
                "metadata": {"task_type": "ensemble"},
            })
    except Exception as exc:
        logger.warning(f"Could not load historical models: {exc}")

    return {
        "live_models": live_models,
        "historical_models": historical_models,
    }


@router.get("/availability", response_model=DataAvailabilityResponse)
def get_data_availability(
    symbol: str = "NIFTY50",
    interval: str = "1m",
    period: str = "7d",
):
    """Get the supported date range, trading days, and availability summary from the live data provider."""
    services = get_services()
    provider = getattr(services.data, "provider", None)
    if provider and hasattr(provider, "get_availability"):
        try:
            info = provider.get_availability(symbol, interval=interval, period=period)
            return DataAvailabilityResponse(**info)
        except Exception as exc:
            logger.warning(f"Error fetching data availability: {exc}")

    return DataAvailabilityResponse(
        symbol=symbol,
        interval=interval,
        period=period,
        min_datetime=None,
        max_datetime=None,
        trading_dates=[],
        trading_hours={"start": "09:15", "end": "15:30"},
        total_candles=0,
        default_date=None,
        default_time="14:30",
    )


@router.post("/market-window")
def get_market_window(req: MarketWindowRequest):
    """Fetch the market data window for input table display (real-time stream or historical point-in-time)."""
    services = get_services()
    try:
        provider = getattr(services.data, "provider", None)
        if req.point_in_time and provider and hasattr(provider, "fetch_point_in_time"):
            from zoneinfo import ZoneInfo
            ist = ZoneInfo("Asia/Kolkata")
            pit_str = str(req.point_in_time).strip().replace("T", " ")
            if len(pit_str) == 16:
                pit_dt = datetime.strptime(pit_str, "%Y-%m-%d %H:%M").replace(tzinfo=ist)
            elif len(pit_str) >= 19:
                pit_dt = datetime.strptime(pit_str[:19], "%Y-%m-%d %H:%M:%S").replace(tzinfo=ist)
            else:
                dt_p = datetime.fromisoformat(str(req.point_in_time))
                pit_dt = dt_p.replace(tzinfo=ist) if dt_p.tzinfo is None else dt_p.astimezone(ist)

            frame = provider.fetch_point_in_time(
                req.symbol, req.interval, pit_dt, req.minutes, period=req.period or "7d"
            )
        else:
            frame = services.data.get_latest(req.symbol, req.interval, req.minutes)

        if frame is None or frame.empty:
            return {"candles": [], "count": 0, "latest_datetime": None}

        rows = []
        for _, item in frame.iterrows():
            rows.append(MarketCandle(
                datetime=str(item.get("datetime", "")),
                open=float(item.get("Open", 0.0)),
                high=float(item.get("High", 0.0)),
                low=float(item.get("Low", 0.0)),
                close=float(item.get("Close", 0.0)),
                volume=float(item.get("Volume", 0.0)) if "Volume" in item and item["Volume"] == item["Volume"] else None,
            ))
        latest_dt = str(frame.iloc[-1].get("datetime", "")) if len(frame) > 0 else None
        return {
            "candles": rows,
            "count": len(rows),
            "latest_datetime": latest_dt,
        }
    except Exception as exc:
        logger.error(f"Failed to fetch market window: {exc}")
        raise HTTPException(status_code=500, detail=f"Market data unavailable: {exc}")


@router.post("/live", response_model=LivePredictionResponse)
def create_live_prediction(req: LivePredictionCreateRequest):
    """Run a real live prediction (real-time stream or historical point-in-time instant verification)."""
    services = get_services()
    try:
        live_req = LivePredictionRequest(
            symbol=req.symbol,
            interval=req.interval,
            input_window_minutes=req.input_window_minutes,
            prediction_horizon_minutes=req.prediction_horizon_minutes,
            model_id=req.model_id,
            point_in_time=req.point_in_time,
            replay_period=req.replay_period or "7d",
        )
        record = services.predictions.predict_live(live_req)

        # Persist to SQLite repository
        if hasattr(services, "prediction_repository") and services.prediction_repository:
            services.prediction_repository.insert(record)

        return _format_record_response(record)
    except Exception as exc:
        logger.error(f"Live prediction failed: {exc}")
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/evaluate", response_model=EvaluatePendingResponse)
def evaluate_pending_predictions():
    """Check pending predictions against actual market prices if target time has passed."""
    services = get_services()
    try:
        evaluated_records = services.predictions.evaluate_pending()
        if hasattr(services, "prediction_repository") and services.prediction_repository:
            for rec in evaluated_records:
                services.prediction_repository.update_evaluation(rec)
        
        formatted = [_format_record_response(r) for r in evaluated_records]
        return EvaluatePendingResponse(
            evaluated_count=len(formatted),
            evaluated_predictions=formatted,
        )
    except Exception as exc:
        logger.error(f"Evaluation failed: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))


@router.post("/inspect-csv", response_model=InspectCsvResponse)
def inspect_csv_file(req: InspectCsvRequest):
    """Inspect CSV dataset and validate date range and required target columns."""
    services = get_services()
    try:
        path = req.csv_path.strip()
        info = services.historical_test.inspect_csv(path)
        first_dt = info.get("first_datetime")
        last_dt = info.get("last_datetime")
        return InspectCsvResponse(
            path=str(info.get("path", path)),
            columns=info.get("columns", []),
            first_datetime=first_dt.strftime("%Y-%m-%d %H:%M:%S") if hasattr(first_dt, "strftime") else str(first_dt),
            last_datetime=last_dt.strftime("%Y-%m-%d %H:%M:%S") if hasattr(last_dt, "strftime") else str(last_dt),
            sample_rows=int(info.get("sample_rows", 0)),
            has_target_future_close=bool(info.get("has_target_future_close", False)),
            has_target_direction=bool(info.get("has_target_direction", False)),
        )
    except Exception as exc:
        logger.error(f"Inspect CSV failed: {exc}")
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/historical-test", response_model=HistoricalTestResponse)
def run_historical_test(req: HistoricalTestRequest):
    """Run historical backtest of a trained model against a designated CSV dataset and date/time range."""
    services = get_services()
    try:
        # Parse dates and times
        date_from_obj = datetime.strptime(req.date_from, "%Y-%m-%d").date()
        date_to_obj = datetime.strptime(req.date_to, "%Y-%m-%d").date()
        time_from_obj = datetime.strptime(req.time_from, "%H:%M").time()
        time_to_obj = datetime.strptime(req.time_to, "%H:%M").time()

        model_p = req.model_path.strip() if req.model_path else ""
        if req.model_id == "all_models_ensemble" and not model_p:
            model_p = "ensemble"

        result = services.historical_test.run_test(
            csv_path=req.csv_path,
            model_path=model_p,
            model_id=req.model_id,
            date_from=date_from_obj,
            date_to=date_to_obj,
            time_from=time_from_obj,
            time_to=time_to_obj,
            horizon_minutes=req.horizon_minutes,
            interval=req.interval,
        )

        rows: List[HistoricalTestRow] = []
        for r in result.rows:
            dt_str = str(r.get("datetime", ""))
            rows.append(HistoricalTestRow(
                datetime=dt_str,
                current_price=r.get("current_price"),
                predicted_price=r.get("predicted_price"),
                actual_price=r.get("actual_price"),
                error=r.get("error"),
                error_pct=r.get("error_pct"),
                predicted_direction=r.get("predicted_direction"),
                actual_direction=r.get("actual_direction"),
                direction_correct=r.get("direction_correct"),
            ))

        return HistoricalTestResponse(
            samples=result.samples,
            task_type=result.task_type,
            mae=result.mae,
            rmse=result.rmse,
            r2=None if result.r2 is not None and (result.r2 != result.r2) else result.r2,
            direction_accuracy=result.direction_accuracy,
            regression_accuracy=result.regression_accuracy,
            avg_error_rate=result.avg_error_rate,
            avg_price_error=result.avg_price_error,
            correct_direction=result.correct_direction,
            evaluated_direction_samples=result.evaluated_direction_samples,
            baseline_mae=result.baseline_mae,
            baseline_rmse=result.baseline_rmse,
            accuracy=result.accuracy,
            precision=result.precision,
            recall=result.recall,
            f1=result.f1,
            majority_accuracy=result.majority_accuracy,
            date_from=result.date_from,
            date_to=result.date_to,
            time_from=result.time_from,
            time_to=result.time_to,
            model_id=result.model_id,
            model_path=result.model_path,
            rows=rows,
        )
    except Exception as exc:
        logger.error(f"Historical test failed: {exc}")
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/replay-range-test", response_model=HistoricalTestResponse)
def run_replay_range_test(req: ReplayRangeTestRequest):
    """Evaluate live model inference across a date range in the provider's recent market data."""
    try:
        import numpy as np
        import pandas as pd

        services = get_services()
        provider = getattr(services.data, "provider", None)
        if provider is None or not hasattr(provider, "fetch_raw"):
            raise ValueError("The configured market provider does not support historical replay.")
        start = pd.Timestamp(datetime.strptime(req.date_from, "%Y-%m-%d")).tz_localize("Asia/Kolkata")
        end = pd.Timestamp(datetime.strptime(req.date_to, "%Y-%m-%d")).tz_localize("Asia/Kolkata") + pd.Timedelta(days=1) - pd.Timedelta(microseconds=1)
        if start > end:
            raise ValueError("Start date must be on or before end date.")
        if req.input_window_minutes < 1 or req.horizon_minutes < 1:
            raise ValueError("Input window and prediction horizon must be greater than zero.")

        frame = provider.fetch_raw(req.symbol, interval=req.interval, period=req.period)
        if frame is None or frame.empty:
            raise ValueError("No market candles are available for the selected period.")
        frame = frame.copy()
        frame["datetime"] = pd.to_datetime(frame["datetime"], errors="coerce")
        if frame["datetime"].dt.tz is None:
            frame["datetime"] = frame["datetime"].dt.tz_localize("Asia/Kolkata")
        else:
            frame["datetime"] = frame["datetime"].dt.tz_convert("Asia/Kolkata")
        frame = frame.dropna(subset=["datetime", "Close"]).sort_values("datetime").drop_duplicates("datetime").reset_index(drop=True)
        mins_per_candle = {"1m": 1, "2m": 2, "5m": 5, "15m": 15, "30m": 30, "60m": 60, "1h": 60}.get(req.interval, 1)
        stride = max(1, int(np.ceil(req.horizon_minutes / mins_per_candle)))
        history_size = max(req.input_window_minutes + 30, 60)
        # Timestamp.value is always nanoseconds. DatetimeIndex.asi8 may use
        # the source resolution (often seconds), which would make range bounds
        # incomparable and incorrectly produce an empty range.
        timestamps = np.fromiter(
            (stamp.value for stamp in pd.DatetimeIndex(frame["datetime"])),
            dtype=np.int64,
            count=len(frame),
        )
        rows = []
        start_idx = int(np.searchsorted(timestamps, start.value, side="left"))
        end_idx = int(np.searchsorted(timestamps, end.value, side="right"))
        # Keep tests responsive while spreading samples across the full selected range.
        max_forecasts = 120
        range_start_idx = max(start_idx, history_size - 1)
        range_stride = stride * max(1, int(np.ceil(max(0, end_idx - range_start_idx) / max(1, stride * max_forecasts))))
        for idx in range(range_start_idx, end_idx, range_stride):
            point = frame.iloc[idx]["datetime"]
            minute = point.hour * 60 + point.minute
            if minute < 9 * 60 + 15 or minute > 15 * 60 + 30:
                continue
            target_ns = (point + pd.Timedelta(minutes=req.horizon_minutes)).value
            target_idx = int(np.searchsorted(timestamps, target_ns, side="left"))
            if target_idx >= len(frame):
                continue
            sample = frame.iloc[max(0, idx - history_size + 1):idx + 1].copy()
            live_req = LivePredictionRequest(
                symbol=req.symbol, interval=req.interval,
                input_window_minutes=req.input_window_minutes,
                prediction_horizon_minutes=req.horizon_minutes,
                model_id=req.model_id,
            )
            prediction = services.models.predict_live(sample, live_req)
            current = float(frame.iloc[idx]["Close"])
            predicted = float(prediction["predicted_price"])
            actual = float(frame.iloc[target_idx]["Close"])
            predicted_direction = prediction.get("predicted_direction")
            actual_direction = 1 if actual > current else (0 if actual < current else None)
            err = abs(predicted - actual)
            rows.append({
                "datetime": point.isoformat(), "current_price": current,
                "predicted_price": predicted, "actual_price": actual,
                "error": err, "error_pct": err / abs(actual) * 100 if actual else None,
                "predicted_direction": predicted_direction,
                "actual_direction": actual_direction,
                "direction_correct": bool(predicted_direction == actual_direction) if actual_direction is not None and predicted_direction is not None else None,
            })
        if not rows:
            raise ValueError("No evaluable predictions in that date range. Choose dates with enough candles and completed target times.")

        actuals = np.asarray([r["actual_price"] for r in rows], dtype=float)
        preds = np.asarray([r["predicted_price"] for r in rows], dtype=float)
        current = np.asarray([r["current_price"] for r in rows], dtype=float)
        errors = preds - actuals
        directions = [r for r in rows if r["direction_correct"] is not None]
        mae = float(np.mean(np.abs(errors)))
        rmse = float(np.sqrt(np.mean(errors ** 2)))
        ss_total = float(np.sum((actuals - np.mean(actuals)) ** 2))
        r2 = 1 - float(np.sum(errors ** 2)) / ss_total if ss_total > 0 else None
        baseline_mae = float(np.mean(np.abs(current - actuals)))
        baseline_rmse = float(np.sqrt(np.mean((current - actuals) ** 2)))
        direction_accuracy = (sum(r["direction_correct"] for r in directions) / len(directions) * 100) if directions else None
        avg_error_rate = float(np.mean([r["error_pct"] for r in rows if r["error_pct"] is not None]))
        first_dt = pd.Timestamp(rows[0]["datetime"])
        last_dt = pd.Timestamp(rows[-1]["datetime"])
        model_path = services.models.get_model_path(req.model_id) or "ensemble"
        task_type = "ensemble" if req.model_id == "all_models_ensemble" else prediction.get("task_type", "regression")
        return HistoricalTestResponse(
            samples=len(rows), task_type=task_type,
            mae=mae, rmse=rmse, r2=r2, direction_accuracy=direction_accuracy,
            regression_accuracy=max(0.0, 100 - avg_error_rate) if task_type != "classification" else None, avg_error_rate=avg_error_rate,
            price_accuracy=max(0.0, 100 - avg_error_rate),
            avg_price_error=mae, correct_direction=sum(r["direction_correct"] for r in directions),
            evaluated_direction_samples=len(directions), baseline_mae=baseline_mae,
            baseline_rmse=baseline_rmse, accuracy=None, precision=None, recall=None, f1=None,
            majority_accuracy=None, date_from=req.date_from, date_to=req.date_to,
            time_from="09:15", time_to="15:30", model_id=req.model_id,
            model_path=str(model_path), rows=rows,
        )
    except Exception as exc:
        logger.error(f"Replay range test failed: {exc}")
        raise HTTPException(status_code=400, detail=str(exc))
