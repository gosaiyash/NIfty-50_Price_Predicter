from __future__ import annotations
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Optional, Dict, Any, List
from zoneinfo import ZoneInfo
import pandas as pd

IST = ZoneInfo("Asia/Kolkata")


@dataclass
class YFinanceProvider:
    auto_adjust: bool = True
    _cache: Dict[tuple, tuple[float, pd.DataFrame]] = field(default_factory=dict)

    def _ticker(self, symbol: str) -> str:
        if symbol.upper() in {"NIFTY50", "NIFTY 50", "^NSEI"}:
            return "^NSEI"
        return symbol

    def fetch_raw(self, symbol: str, interval: str = "1m", period: str = "7d") -> pd.DataFrame:
        """Download or fetch cached market candles from Yahoo Finance."""
        import time
        now_ts = time.time()
        cache_key = (self._ticker(symbol), interval, period)

        # Check cache (valid for 60 seconds)
        if cache_key in self._cache:
            cached_time, cached_df = self._cache[cache_key]
            if now_ts - cached_time < 60.0:
                return cached_df.copy()

        try:
            import yfinance as yf
        except ImportError as exc:
            raise ImportError("Install yfinance and pandas for live market data.") from exc

        # 1m interval only supports up to 7d in Yahoo Finance; 5m+ supports up to 60d
        actual_period = period
        if interval == "1m" and period not in ("1d", "5d", "7d"):
            actual_period = "7d"

        raw = yf.download(
            self._ticker(symbol),
            period=actual_period,
            interval=interval,
            progress=False,
            auto_adjust=self.auto_adjust,
            group_by="column",
        )

        if raw is None or raw.empty:
            if actual_period == "7d":
                try:
                    raw = yf.download(
                        self._ticker(symbol),
                        period="5d",
                        interval=interval,
                        progress=False,
                        auto_adjust=self.auto_adjust,
                        group_by="column",
                    )
                except Exception:
                    pass

        if raw is None or raw.empty:
            # Fallback to previously cached data for symbol/interval if available
            for (s, i, _), (_, prev_df) in self._cache.items():
                if s == symbol and i == interval and not prev_df.empty:
                    return prev_df.copy()
            raise RuntimeError(f"No market data returned by yfinance for {symbol} ({interval}, {period}).")

        if isinstance(raw.columns, pd.MultiIndex):
            raw.columns = raw.columns.get_level_values(0)

        raw = raw.reset_index()
        dt_col = "Datetime" if "Datetime" in raw.columns else "Date"
        raw = raw.rename(columns={dt_col: "datetime"})
        raw["datetime"] = pd.to_datetime(raw["datetime"], errors="coerce")

        if getattr(raw["datetime"].dt, "tz", None) is not None:
            raw["datetime"] = raw["datetime"].dt.tz_convert(IST)
        else:
            raw["datetime"] = raw["datetime"].dt.tz_localize(IST)

        required = ["datetime", "Open", "High", "Low", "Close"]
        if "Volume" in raw.columns:
            required.append("Volume")
        raw = raw[required].copy()
        if "Volume" not in raw.columns:
            raw["Volume"] = 0.0

        raw = raw.dropna(subset=["datetime", "Open", "High", "Low", "Close"])
        raw = raw.sort_values("datetime").drop_duplicates("datetime").reset_index(drop=True)

        self._cache[cache_key] = (now_ts, raw)
        return raw.copy()

    def fetch_latest(
        self, symbol: str, interval: str, minutes: int, period: str = "7d"
    ) -> pd.DataFrame:
        raw = self.fetch_raw(symbol, interval=interval, period=period)
        return raw.tail(minutes).reset_index(drop=True)

    def fetch_point_in_time(
        self,
        symbol: str,
        interval: str,
        point_in_time: datetime,
        minutes: int,
        period: str = "7d",
    ) -> pd.DataFrame:
        """Fetch candles leading up to a specific historical point in time."""
        raw = self.fetch_raw(symbol, interval=interval, period=period)
        target_ts = pd.Timestamp(point_in_time)
        if target_ts.tzinfo is None:
            target_ts = target_ts.tz_localize(IST)
        else:
            target_ts = target_ts.tz_convert(IST)

        filtered = raw[raw["datetime"] <= target_ts]
        if filtered.empty:
            raise RuntimeError(
                f"No market data found on or before {point_in_time.strftime('%Y-%m-%d %H:%M:%S')}."
            )
        return filtered.tail(minutes).reset_index(drop=True)

    def fetch_target_price(
        self, symbol: str, interval: str, target_time: datetime
    ) -> Optional[float]:
        return self.fetch_target_price_at(symbol, interval, target_time, period="7d")

    def fetch_target_price_at(
        self,
        symbol: str,
        interval: str,
        target_time: datetime,
        period: str = "7d",
    ) -> Optional[float]:
        """Fetch the exact or immediate subsequent realized candle close price at target_time."""
        raw = self.fetch_raw(symbol, interval=interval, period=period)
        if raw.empty:
            return None

        target_ts = pd.Timestamp(target_time)
        if target_ts.tzinfo is None:
            target_ts = target_ts.tz_localize(IST)
        else:
            target_ts = target_ts.tz_convert(IST)

        available = raw[raw["datetime"] >= target_ts]
        if available.empty:
            return None
        return float(available.iloc[0]["Close"])

    def get_availability(
        self,
        symbol: str = "NIFTY50",
        interval: str = "1m",
        period: str = "7d",
    ) -> Dict[str, Any]:
        """Retrieve the supported live data range, trading dates, and availability summary."""
        raw = self.fetch_raw(symbol, interval=interval, period=period)
        if raw.empty:
            return {
                "symbol": symbol,
                "interval": interval,
                "period": period,
                "min_datetime": None,
                "max_datetime": None,
                "trading_dates": [],
                "trading_hours": {"start": "09:15", "end": "15:30"},
                "total_candles": 0,
                "default_date": None,
                "default_time": "14:30",
            }

        dates_series = raw["datetime"].dt.strftime("%Y-%m-%d")
        unique_dates: List[str] = sorted(list(dates_series.unique()), reverse=True)
        min_dt = raw["datetime"].iloc[0].isoformat()
        max_dt = raw["datetime"].iloc[-1].isoformat()

        # Choose a sensible default date and time
        default_date = unique_dates[0] if unique_dates else ""
        default_time = "14:30"

        return {
            "symbol": symbol,
            "interval": interval,
            "period": period,
            "min_datetime": min_dt,
            "max_datetime": max_dt,
            "trading_dates": unique_dates,
            "trading_hours": {"start": "09:15", "end": "15:30"},
            "total_candles": len(raw),
            "default_date": default_date,
            "default_time": default_time,
        }
