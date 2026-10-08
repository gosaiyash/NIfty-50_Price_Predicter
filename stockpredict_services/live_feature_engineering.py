from __future__ import annotations

import numpy as np
import pandas as pd


def build_model_features(frame: pd.DataFrame) -> pd.DataFrame:
    """Build the feature contract used by the StockPredict tabular models."""
    df = frame.copy()
    rename = {str(c).strip().lower(): c for c in df.columns}
    for needed in ("open", "high", "low", "close", "volume"):
        if needed not in rename:
            if needed == "volume":
                df["volume"] = 0.0
            else:
                raise ValueError(f"Live data is missing required column: {needed}")
        else:
            df[needed] = pd.to_numeric(df[rename[needed]], errors="coerce")

    close = df["close"]
    open_ = df["open"]
    high = df["high"]
    low = df["low"]

    base = open_.replace(0, np.nan)
    df["body_pct"] = (close - open_) / base * 100.0
    df["range_pct"] = (high - low) / base * 100.0
    df["upper_wick_pct"] = (high - pd.concat([open_, close], axis=1).max(axis=1)) / base * 100.0
    df["lower_wick_pct"] = (pd.concat([open_, close], axis=1).min(axis=1) - low) / base * 100.0

    for n in (1, 5, 15, 30):
        df[f"return_{n}"] = close.pct_change(n)
    for n in (5, 15, 30):
        sma = close.rolling(n).mean()
        df[f"sma_{n}"] = sma
        df[f"sma_gap_{n}"] = (close - sma) / sma.replace(0, np.nan)
    ema10 = close.ewm(span=10, adjust=False).mean()
    df["ema_10"] = ema10
    df["ema_gap_10"] = (close - ema10) / ema10.replace(0, np.nan)
    returns = close.pct_change()
    df["volatility_5"] = returns.rolling(5).std()
    df["volatility_15"] = returns.rolling(15).std()
    low20 = low.rolling(20).min()
    high20 = high.rolling(20).max()
    df["position_20"] = (close - low20) / (high20 - low20).replace(0, np.nan)

    if "datetime" in df.columns:
        dt = pd.to_datetime(df["datetime"], errors="coerce")
    else:
        dt = pd.Series(pd.date_range(end=pd.Timestamp.now(tz="Asia/Kolkata"), periods=len(df), freq="min"), index=df.index)
    df["hour"] = dt.dt.hour
    df["minute"] = dt.dt.minute
    df["minutes_from_open"] = (dt.dt.hour * 60 + dt.dt.minute) - (9 * 60 + 15)
    minute_of_day = dt.dt.hour * 60 + dt.dt.minute
    angle = 2.0 * np.pi * minute_of_day / (24.0 * 60.0)
    df["time_sin"] = np.sin(angle)
    df["time_cos"] = np.cos(angle)
    return df
