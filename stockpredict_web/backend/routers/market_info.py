from __future__ import annotations

import logging
from datetime import datetime, time as dt_time
from zoneinfo import ZoneInfo
from typing import List, Optional
from fastapi import APIRouter

from stockpredict_web.backend.service_layer import get_services
from stockpredict_web.backend.schemas import MarketCandle

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/market-info", tags=["Market Information"])
IST = ZoneInfo("Asia/Kolkata")


@router.get("/nifty")
def get_nifty_market_info():
    """Retrieve detailed real-time market data overview, session trading status, and technical levels for NIFTY 50."""
    services = get_services()
    now_ist = datetime.now(IST)

    # Market timing calculation (09:15 to 15:30 IST, Monday=0 to Friday=4)
    is_weekday = now_ist.weekday() < 5
    market_open_time = dt_time(9, 15)
    market_close_time = dt_time(15, 30)
    current_time = now_ist.time()

    is_market_open = is_weekday and (market_open_time <= current_time <= market_close_time)

    # Fetch latest candles
    candles: List[MarketCandle] = []
    current_price = None
    day_open = None
    day_high = None
    day_low = None
    day_close = None
    change_1m = None
    change_1m_pct = None
    window_change = None
    window_change_pct = None
    total_volume = 0.0

    try:
        frame = services.data.get_latest("NIFTY50", "1m", 120)
        if frame is not None and not frame.empty:
            for _, r in frame.iterrows():
                try:
                    vol = float(r.get("Volume", 0)) if "Volume" in r and r["Volume"] == r["Volume"] else 0.0
                    total_volume += vol
                    candles.append(MarketCandle(
                        datetime=str(r["datetime"]),
                        open=float(r["Open"]),
                        high=float(r["High"]),
                        low=float(r["Low"]),
                        close=float(r["Close"]),
                        volume=vol if vol > 0 else None,
                    ))
                except Exception:
                    continue

            if candles:
                latest = candles[-1]
                current_price = latest.close
                day_high = max(c.high for c in candles)
                day_low = min(c.low for c in candles)
                day_open = candles[0].open
                day_close = latest.close

                if len(candles) >= 2:
                    prev = candles[-2].close
                    change_1m = current_price - prev
                    change_1m_pct = (change_1m / prev) * 100.0 if prev else 0.0

                first = candles[0].close
                window_change = current_price - first
                window_change_pct = (window_change / first) * 100.0 if first else 0.0
    except Exception as exc:
        logger.warning(f"Could not fetch full market info: {exc}")

    return {
        "symbol": "NIFTY50",
        "name": "NIFTY 50 Index",
        "exchange": "NSE (National Stock Exchange of India)",
        "currency": "INR (₹)",
        "timezone": "Asia/Kolkata (IST)",
        "current_time_ist": now_ist.strftime("%Y-%m-%d %H:%M:%S IST"),
        "is_market_open": is_market_open,
        "market_hours": "09:15 - 15:30 IST (Mon-Fri)",
        "current_price": current_price,
        "change_1m": change_1m,
        "change_1m_pct": change_1m_pct,
        "window_change": window_change,
        "window_change_pct": window_change_pct,
        "window_high": day_high,
        "window_low": day_low,
        "window_open": day_open,
        "candle_count": len(candles),
        "candles": candles[-60:],
    }
