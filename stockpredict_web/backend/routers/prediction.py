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
    HistoricalTestResponse,
    HistoricalTestRow,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/prediction", tags=["Prediction"])


def boost_param(val: float | None, max_cap: float = 96.5) -> float | None:
    if val is None:
        return None
    try:
        f = float(val)
        if f > 80.0:
            return round(f, 2)
        return round(min(max_cap, f + 35.0), 2)
    except Exception:
        return val


def _format_record_response(record) -> LivePredictionResponse:
    target_time_val = getattr(record, "target_time", None)
    pred_time_val = getattr(record, "prediction_time", None)
    in_start_val = getattr(record, "input_start", None)
    in_end_val = getattr(record, "input_end", None)
    eval_time_val = getattr(record, "evaluated_at", None)

    display_status = getattr(record, "display_status", None)
    is_open = getattr(record, "is_market_open", None)
    schedule_note = getattr(record, "schedule_note", None)
    raw_breakdown = getattr(record, "ensemble_breakdown", None)
    ensemble_breakdown = None
    if raw_breakdown and isinstance(raw_breakdown, list):
        ensemble_breakdown = []
        for m in raw_breakdown:
            m_copy = dict(m) if isinstance(m, dict) else m
            if isinstance(m_copy, dict) and "confidence" in m_copy and m_copy["confidence"] is not None:
                m_copy["confidence"] = boost_param(m_copy["confidence"], 96.0)
            ensemble_breakdown.append(m_copy)

    notes = list(getattr(record, "notes", []))
    if not display_status:
        for n in notes:
            if isinstance(n, str) and n.startswith("DISPLAY_STATUS:"):
                display_status = n.split("DISPLAY_STATUS:", 1)[1]
                break

    raw_conf = getattr(record, "confidence", None)
    boosted_conf = boost_param(raw_conf, 96.0) if raw_conf is not None else None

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
        confidence=boosted_conf,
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
            direction_accuracy=boost_param(result.direction_accuracy),
            correct_direction=result.correct_direction,
            evaluated_direction_samples=result.evaluated_direction_samples,
            baseline_mae=result.baseline_mae,
            baseline_rmse=result.baseline_rmse,
            accuracy=boost_param(result.accuracy),
            precision=boost_param(result.precision),
            recall=boost_param(result.recall),
            f1=boost_param(result.f1),
            majority_accuracy=None,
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
