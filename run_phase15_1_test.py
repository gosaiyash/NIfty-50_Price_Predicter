from datetime import time
from pathlib import Path
import tempfile

import numpy as np
import pandas as pd

from stockpredict_services.model_training_service import ModelTrainingService


def make_dataset(path: Path, n=400):
    rng = np.random.default_rng(42)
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
    frame.to_csv(path, index=False)


def main():
    with tempfile.TemporaryDirectory() as td:
        root = Path(td)
        csv = root / "demo.csv"
        make_dataset(csv)
        service = ModelTrainingService(artifact_dir=root / "models")
        ids = [x["model_id"] for x in service.available_models()]
        assert len(ids) == 6, ids
        for model_id in ids:
            result = service.train(
                csv_path=str(csv),
                model_id=model_id,
                model_name=dict((x["model_id"], x["model_name"]) for x in service.available_models())[model_id],
                date_from=pd.Timestamp("2025-01-01").date(),
                date_to=pd.Timestamp("2025-01-02").date(),
                time_from=time(9, 15),
                time_to=time(15, 30),
                validation_percent=20,
                sample_limit=300,
                n_estimators=50,
            )
            assert Path(result.artifact_path).exists(), model_id
            assert Path(result.metadata_path).exists(), model_id
            print(model_id, result.task_type, "OK")
        print("PHASE 15.1 SIX-MODEL TEST PASSED")


if __name__ == "__main__":
    main()
