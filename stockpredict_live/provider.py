from __future__ import annotations
from dataclasses import dataclass
from datetime import datetime
from typing import Optional
import pandas as pd


@dataclass
class YFinanceProvider:
    auto_adjust: bool = True

    def _ticker(self, symbol: str) -> str:
        if symbol.upper() in {"NIFTY50", "NIFTY 50", "^NSEI"}:
            return "^NSEI"
        return symbol

    def fetch_latest(self, symbol: str, interval: str, minutes: int) -> pd.DataFrame:
        try:
            import yfinance as yf
        except ImportError as exc:
            raise ImportError("Install yfinance and pandas for live data.") from exc

        raw = yf.download(
            self._ticker(symbol),
            period="1d",
            interval=interval,
            progress=False,
            auto_adjust=self.auto_adjust,
            group_by="column",
        )
        if raw is None or raw.empty:
            raise RuntimeError("No market data returned by yfinance.")

        if isinstance(raw.columns, pd.MultiIndex):
            raw.columns = raw.columns.get_level_values(0)

        raw = raw.reset_index()
        dt_col = "Datetime" if "Datetime" in raw.columns else "Date"
        raw = raw.rename(columns={dt_col: "datetime"})
        raw["datetime"] = pd.to_datetime(raw["datetime"], errors="coerce")

        if getattr(raw["datetime"].dt, "tz", None) is not None:
            raw["datetime"] = raw["datetime"].dt.tz_convert("Asia/Kolkata")

        required = ["datetime", "Open", "High", "Low", "Close"]
        if "Volume" in raw.columns:
            required.append("Volume")
        raw = raw[required].copy()
        if "Volume" not in raw.columns:
            raw["Volume"] = 0.0

        raw = raw.dropna(subset=["datetime", "Open", "High", "Low", "Close"])
        raw = raw.sort_values("datetime").drop_duplicates("datetime")
        return raw.tail(minutes).reset_index(drop=True)

    def fetch_target_price(
        self, symbol: str, interval: str, target_time: datetime
    ) -> Optional[float]:
        data = self.fetch_latest(symbol, interval, minutes=120)
        if data.empty:
            return None

        target = pd.Timestamp(target_time)
        if target.tzinfo is None:
            target = target.tz_localize("Asia/Kolkata")

        available = data[data["datetime"] >= target]
        if available.empty:
            return None
        return float(available.iloc[0]["Close"])
