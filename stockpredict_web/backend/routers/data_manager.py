from __future__ import annotations

import logging
import os
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List
from fastapi import APIRouter, File, HTTPException, UploadFile
import numpy as np
import pandas as pd

from stockpredict_services.historical_test_service import _canonical_column, _read_datetime
from stockpredict_web.backend.service_layer import PROJECT_ROOT
from stockpredict_web.backend.schemas import DatasetFileInfo, DatasetInspectResponse

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/data-manager", tags=["Data Manager"])

DATA_DIR = PROJECT_ROOT / "data"


@router.get("/files", response_model=List[DatasetFileInfo])
def list_dataset_files():
    """List available CSV dataset files in the project data directory and root."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    files: List[DatasetFileInfo] = []

    # Search in data/ and project root
    search_paths = list(DATA_DIR.glob("*.csv")) + list(PROJECT_ROOT.glob("*.csv"))
    seen = set()

    for path in sorted(search_paths, key=lambda p: p.stat().st_mtime, reverse=True):
        resolved = str(path.resolve())
        if resolved in seen:
            continue
        seen.add(resolved)
        stat = path.stat()
        files.append(DatasetFileInfo(
            filename=path.name,
            filepath=resolved,
            size_bytes=stat.st_size,
            modified_time=datetime.fromtimestamp(stat.st_mtime).astimezone().strftime("%Y-%m-%d %H:%M:%S"),
            is_sample="sample" in path.name.lower() or "demo" in path.name.lower(),
        ))

    return files


@router.post("/upload", response_model=DatasetFileInfo)
async def upload_dataset_file(file: UploadFile = File(...)):
    """Upload a CSV dataset file for training or historical testing."""
    if not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files (.csv) are supported.")

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    dest_path = DATA_DIR / file.filename

    try:
        content = await file.read()
        dest_path.write_bytes(content)
        stat = dest_path.stat()
        return DatasetFileInfo(
            filename=dest_path.name,
            filepath=str(dest_path.resolve()),
            size_bytes=stat.st_size,
            modified_time=datetime.fromtimestamp(stat.st_mtime).astimezone().strftime("%Y-%m-%d %H:%M:%S"),
            is_sample=False,
        )
    except Exception as exc:
        logger.error(f"Failed to upload dataset: {exc}")
        raise HTTPException(status_code=500, detail=f"Upload failed: {exc}")


@router.post("/inspect", response_model=DatasetInspectResponse)
def inspect_dataset_file(req: dict):
    """Perform in-depth structural inspection on a CSV dataset."""
    filepath = req.get("filepath", "").strip()
    if not filepath:
        raise HTTPException(status_code=400, detail="Filepath is required.")

    path = Path(filepath).expanduser().resolve()
    if not path.exists():
        raise HTTPException(status_code=404, detail=f"File not found: {filepath}")

    try:
        frame = pd.read_csv(path)
        rows_count = len(frame)
        cols = [str(c) for c in frame.columns]

        # Datetime detection
        first_dt = None
        last_dt = None
        try:
            dt = _read_datetime(frame).dropna()
            if not dt.empty:
                first_dt = dt.min().strftime("%Y-%m-%d %H:%M:%S")
                last_dt = dt.max().strftime("%Y-%m-%d %H:%M:%S")
        except Exception:
            pass

        # Targets readiness
        has_future_close = _canonical_column(frame, "target_future_close") is not None
        has_direction = _canonical_column(frame, "target_direction") is not None
        has_close = _canonical_column(frame, "Close") is not None

        # Data types and nulls
        col_types = {str(c): str(t) for c, t in frame.dtypes.items()}
        null_counts = {str(c): int(n) for c, n in frame.isna().sum().items()}

        # Sample preview (first 10 rows)
        preview_data = frame.head(10).replace({np.nan: None}).to_dict(orient="records")

        return DatasetInspectResponse(
            filepath=str(path),
            filename=path.name,
            rows=rows_count,
            columns=cols,
            first_datetime=first_dt,
            last_datetime=last_dt,
            has_target_future_close=has_future_close,
            has_target_direction=has_direction,
            has_close=has_close,
            column_types=col_types,
            null_counts=null_counts,
            sample_preview=preview_data,
        )
    except Exception as exc:
        logger.error(f"Inspection failed for {filepath}: {exc}")
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/generate-sample", response_model=DatasetFileInfo)
def generate_sample_dataset(rows: int = 500):
    """Generate a realistic synthetic NIFTY 50 dataset containing all 29 technical indicators and targets."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    sample_file = DATA_DIR / "sample_nifty50_data.csv"

    rng = np.random.default_rng(42)
    n = max(rows, 100)
    dt = pd.date_range("2025-01-01 09:15", periods=n, freq="min")
    close = 25000 + np.cumsum(rng.normal(0, 3, size=n))
    future = np.roll(close, -5)
    future[-5:] = np.nan
    direction = (future > close).astype(float)
    direction[-5:] = np.nan

    frame = pd.DataFrame({
        "datetime": dt,
        "open": close + rng.normal(0, 0.5, n),
        "high": close + rng.uniform(0, 3, n),
        "low": close - rng.uniform(0, 3, n),
        "close": close,
        "Open": close + rng.normal(0, 0.5, n),
        "High": close + rng.uniform(0, 3, n),
        "Low": close - rng.uniform(0, 3, n),
        "Close": close,
        "Volume": rng.integers(1000, 5000, n),
        "volume": rng.integers(1000, 5000, n),
        "body_pct": rng.normal(0, 0.01, n),
        "range_pct": rng.uniform(0.0001, 0.01, n),
        "upper_wick_pct": rng.uniform(0, 0.005, n),
        "lower_wick_pct": rng.uniform(0, 0.005, n),
        "return_1": rng.normal(0, 0.001, n),
        "return_5": rng.normal(0, 0.002, n),
        "return_15": rng.normal(0, 0.003, n),
        "return_30": rng.normal(0, 0.004, n),
        "sma_5": close,
        "sma_15": close,
        "sma_30": close,
        "sma_gap_5": rng.normal(0, 1, n),
        "sma_gap_15": rng.normal(0, 1, n),
        "sma_gap_30": rng.normal(0, 1, n),
        "ema_10": close,
        "ema_gap_10": rng.normal(0, 1, n),
        "volatility_5": rng.uniform(0, 0.01, n),
        "volatility_15": rng.uniform(0, 0.01, n),
        "position_20": rng.uniform(0, 1, n),
        "hour": np.full(n, 9),
        "minute": np.arange(n) % 60,
        "minutes_from_open": np.arange(n),
        "time_sin": np.sin(np.arange(n) / 60),
        "time_cos": np.cos(np.arange(n) / 60),
        "target_future_close": future,
        "target_direction": direction,
    })

    frame.to_csv(sample_file, index=False)
    stat = sample_file.stat()

    return DatasetFileInfo(
        filename=sample_file.name,
        filepath=str(sample_file.resolve()),
        size_bytes=stat.st_size,
        modified_time=datetime.fromtimestamp(stat.st_mtime).astimezone().strftime("%Y-%m-%d %H:%M:%S"),
        is_sample=True,
    )
