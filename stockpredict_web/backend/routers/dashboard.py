from __future__ import annotations

import logging
from typing import List
from fastapi import APIRouter, HTTPException

from stockpredict_web.backend.service_layer import get_services
from stockpredict_web.backend.schemas import (
    DashboardSummaryResponse,
    EvaluationSummary,
    RecentPredictionItem,
    ModelCapabilityItem,
    MarketCandlesResponse,
    MarketCandle,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/summary", response_model=DashboardSummaryResponse)
def get_dashboard_summary():
    """Retrieve full dashboard summary including evaluation metrics, recent predictions, and active model status."""
    services = get_services()
    try:
        raw_summary = services.dashboard.get_summary()
    except Exception as exc:
        logger.error(f"Error fetching dashboard summary: {exc}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch summary: {exc}")

    # Parse evaluation metrics
    raw_eval = raw_summary.get("evaluation", {})
    evaluation = EvaluationSummary(
        total_predictions=int(raw_eval.get("total_predictions", 0)),
        evaluated_predictions=int(raw_eval.get("evaluated_predictions", 0)),
        pending_predictions=int(raw_eval.get("pending_predictions", 0)),
        correct_direction_predictions=int(raw_eval.get("correct_direction_predictions", 0)),
        live_direction_accuracy=raw_eval.get("live_direction_accuracy"),
    )

    # Parse recent predictions
    recent_items: List[RecentPredictionItem] = []
    for r in raw_summary.get("recent_predictions", []):
        try:
            recent_items.append(RecentPredictionItem(
                prediction_id=str(r.get("prediction_id", "")),
                model_id=str(r.get("model_id", "")),
                symbol=str(r.get("symbol", "NIFTY50")),
                interval=str(r.get("interval", "1m")),
                prediction_time=str(r.get("prediction_time", "")),
                target_time=str(r.get("target_time", "")),
                predicted_price=float(r["predicted_price"]) if r.get("predicted_price") is not None else None,
                predicted_direction=int(r["predicted_direction"]) if r.get("predicted_direction") is not None else None,
                status=str(r.get("status", "PENDING")),
                actual_price=float(r["actual_price"]) if r.get("actual_price") is not None else None,
                price_error=float(r["price_error"]) if r.get("price_error") is not None else None,
                price_error_pct=float(r["price_error_pct"]) if r.get("price_error_pct") is not None else None,
                direction_correct=int(r["direction_correct"]) if r.get("direction_correct") is not None else None,
                evaluated_at=str(r["evaluated_at"]) if r.get("evaluated_at") is not None else None,
            ))
        except Exception as item_exc:
            logger.warning(f"Error parsing recent item: {item_exc}")

    # Parse available models
    models_items: List[ModelCapabilityItem] = []
    for m in raw_summary.get("available_models", []):
        m_name = str(m.get("name", m.get("model_name", "")))
        models_items.append(ModelCapabilityItem(
            model_id=str(m.get("model_id", "")),
            name=m_name,
            model_name=m_name,
            active=bool(m.get("active", False)),
            intervals=[str(x) for x in m.get("intervals", [])],
            input_windows=[int(x) for x in m.get("input_windows", [])],
            horizons=[int(x) for x in m.get("horizons", [])],
        ))

    # Fetch latest market price and 1m change from real data service
    latest_close = None
    change_1m = None
    change_1m_pct = None
    market_status = "CONNECTED"

    try:
        frame = services.data.get_latest("NIFTY50", "1m", 5)
        if frame is not None and not frame.empty:
            latest = frame.iloc[-1]
            latest_close = float(latest["Close"])
            if len(frame) >= 2:
                prev_close = float(frame.iloc[-2]["Close"])
                if prev_close > 0:
                    change_1m = latest_close - prev_close
                    change_1m_pct = (change_1m / prev_close) * 100.0
    except Exception as data_exc:
        logger.warning(f"Could not fetch real-time NIFTY candle: {data_exc}")
        market_status = f"LIMITED: {data_exc}"

    return DashboardSummaryResponse(
        evaluation=evaluation,
        recent_predictions=recent_items,
        available_models=models_items,
        latest_nifty_close=latest_close,
        nifty_1m_change=change_1m,
        nifty_1m_change_pct=change_1m_pct,
        market_status=market_status,
    )


@router.get("/market-candles", response_model=MarketCandlesResponse)
def get_market_candles(symbol: str = "NIFTY50", interval: str = "1m", minutes: int = 60):
    """Fetch real market candles for chart visualization without fabricating data."""
    services = get_services()
    try:
        frame = services.data.get_latest(symbol, interval, minutes)
        candles: List[MarketCandle] = []
        if frame is not None and not frame.empty:
            for _, row in frame.iterrows():
                try:
                    dt_val = str(row["datetime"])
                    candles.append(MarketCandle(
                        datetime=dt_val,
                        open=float(row["Open"]),
                        high=float(row["High"]),
                        low=float(row["Low"]),
                        close=float(row["Close"]),
                        volume=float(row.get("Volume", 0)) if "Volume" in row and row["Volume"] == row["Volume"] else None,
                    ))
                except Exception:
                    continue

        latest = candles[-1] if candles else None
        return MarketCandlesResponse(
            symbol=symbol,
            interval=interval,
            candles=candles,
            latest_candle=latest,
        )
    except Exception as exc:
        logger.error(f"Failed to fetch market candles: {exc}")
        raise HTTPException(status_code=500, detail=f"Market data fetch failed: {exc}")
