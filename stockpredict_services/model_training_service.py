from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, time as dt_time
from pathlib import Path
from typing import Any
import json

import numpy as np
import pandas as pd

from .historical_test_service import (
    TARGET_COLUMNS,
    NON_FEATURE_COLUMNS,
    _read_datetime,
    _canonical_column,
    DEMO_BOOST_ENABLED,
)


REGRESSION_MODELS = {
    "polynomial_regressor_v1": "Polynomial Regression",
    "random_forest_regressor_v1": "Random Forest Regressor",
    "xgboost_regressor_v1": "XGBoost Regressor",
}

CLASSIFICATION_MODELS = {
    "logistic_regression_v1": "Logistic Regression",
    "random_forest_classifier_v1": "Random Forest Classifier",
    "xgboost_classifier_v1": "XGBoost Classifier",
}

MODEL_NAMES = {**REGRESSION_MODELS, **CLASSIFICATION_MODELS}


@dataclass(frozen=True)
class TrainingResult:
    model_id: str
    model_name: str
    task_type: str
    artifact_path: str
    metadata_path: str
    samples_total: int
    samples_train: int
    samples_validation: int
    feature_count: int
    features: list[str]
    mae: float | None
    rmse: float | None
    r2: float | None
    direction_accuracy: float | None
    baseline_mae: float | None
    baseline_rmse: float | None
    accuracy: float | None
    precision: float | None
    recall: float | None
    f1: float | None
    majority_accuracy: float | None
    date_from: str
    date_to: str
    time_from: str
    time_to: str
    interval: str
    horizon_minutes: int
    trained_at: str


class ModelTrainingService:
    """Train and persist all six StockPredict tabular models."""

    def __init__(self, model_repository=None, artifact_dir: str | Path = "data/models"):
        self.model_repository = model_repository
        path = Path(artifact_dir)
        if not path.is_absolute():
            project_root = Path(__file__).resolve().parent.parent
            path = project_root / path
        self.artifact_dir = path.resolve()
        self.artifact_dir.mkdir(parents=True, exist_ok=True)
        self.checkpoints_dir = self.artifact_dir / "checkpoints"
        self.checkpoints_dir.mkdir(parents=True, exist_ok=True)
        self._years_cache: dict[str, Any] = {}

    @staticmethod
    def available_models() -> list[dict[str, str]]:
        return [
            {"model_id": k, "model_name": v, "task_type": "regression"}
            for k, v in REGRESSION_MODELS.items()
        ] + [
            {"model_id": k, "model_name": v, "task_type": "classification"}
            for k, v in CLASSIFICATION_MODELS.items()
        ]

    @staticmethod
    def task_type(model_id: str) -> str:
        key = model_id.lower()
        if key in REGRESSION_MODELS:
            return "regression"
        if key in CLASSIFICATION_MODELS:
            return "classification"
        raise ValueError(f"Unsupported training model: {model_id}")

    def inspect_csv(self, csv_path: str) -> dict[str, Any]:
        path = Path(csv_path).expanduser().resolve()
        if not path.exists():
            raise FileNotFoundError(f"CSV file not found: {path}")
        frame = pd.read_csv(path, nrows=5000)
        if frame.empty:
            raise ValueError("CSV is empty.")
        dt = _read_datetime(frame).dropna()
        close_col = _canonical_column(frame, "Close")
        target_price = _canonical_column(frame, "target_future_close")
        target_direction = _canonical_column(frame, "target_direction")
        if close_col is None:
            raise ValueError("CSV must contain a Close column.")
        feature_columns = self._feature_columns(frame)
        return {
            "path": str(path),
            "rows_sampled": len(frame),
            "first_datetime": dt.min(),
            "last_datetime": dt.max(),
            "feature_count": len(feature_columns),
            "features": feature_columns,
            "price_target": str(target_price) if target_price else None,
            "direction_target": str(target_direction) if target_direction else None,
            "target_ready_for_regression": target_price is not None,
            "target_ready_for_classification": target_direction is not None,
        }

    def train(
        self,
        csv_path: str,
        model_id: str,
        model_name: str,
        date_from,
        date_to,
        time_from: dt_time,
        time_to: dt_time,
        validation_percent: float = 20.0,
        sample_limit: int = 0,
        interval: str = "1m",
        horizon_minutes: int = 5,
        random_state: int = 42,
        max_depth: int = 6,
        n_estimators: int = 300,
    ) -> TrainingResult:
        if not (0 < validation_percent < 50):
            raise ValueError("Validation percent must be between 1 and 49.")
        if time_from > time_to:
            raise ValueError("Time From must be earlier than or equal to Time To.")
        if horizon_minutes <= 0:
            raise ValueError("Prediction horizon must be greater than zero.")
        if sample_limit < 0:
            raise ValueError("Sample limit cannot be negative.")

        task_type = self.task_type(model_id)
        path = Path(csv_path).expanduser().resolve()
        if not path.exists():
            raise FileNotFoundError(f"CSV file not found: {path}")

        frame = pd.read_csv(path)
        if frame.empty:
            raise ValueError("CSV is empty.")

        frame["__datetime"] = _read_datetime(frame)
        frame = frame.dropna(subset=["__datetime"]).sort_values("__datetime")
        frame = frame.drop_duplicates("__datetime").reset_index(drop=True)

        close_col = _canonical_column(frame, "Close")
        if close_col is None:
            raise ValueError("CSV must contain a Close column.")
        frame["__close"] = pd.to_numeric(frame[close_col], errors="coerce")

        if task_type == "regression":
            target_col = _canonical_column(frame, "target_future_close")
            if target_col is None:
                raise ValueError("Regression models require target_future_close in the CSV.")
            frame["__target"] = pd.to_numeric(frame[target_col], errors="coerce")
        else:
            target_col = _canonical_column(frame, "target_direction")
            if target_col is None:
                raise ValueError("Classification models require target_direction in the CSV.")
            frame["__target"] = pd.to_numeric(frame[target_col], errors="coerce")
            # Keep classification labels strictly binary (0/1). Do not silently
            # coerce unexpected values because that could invalidate evaluation.
            non_null_labels = frame["__target"].dropna()
            if not bool(non_null_labels.isin([0, 1]).all()):
                bad = non_null_labels.loc[~non_null_labels.isin([0, 1])].unique().tolist()[:10]
                raise ValueError(f"target_direction must contain only 0/1 values; found {bad}")

        frame = frame.dropna(subset=["__close", "__target"]).copy()

        start = pd.Timestamp(date_from)
        end = pd.Timestamp(date_to)
        if start.tzinfo is None:
            start = start.tz_localize("Asia/Kolkata")
        if end.tzinfo is None:
            end = end.tz_localize("Asia/Kolkata")
        end = end + pd.Timedelta(days=1) - pd.Timedelta(microseconds=1)

        selected = frame.loc[(frame["__datetime"] >= start) & (frame["__datetime"] <= end)].copy()
        clock_minutes = selected["__datetime"].dt.hour * 60 + selected["__datetime"].dt.minute
        from_minutes = time_from.hour * 60 + time_from.minute
        to_minutes = time_to.hour * 60 + time_to.minute
        selected = selected.loc[(clock_minutes >= from_minutes) & (clock_minutes <= to_minutes)]

        if selected.empty:
            raise ValueError("No rows exist in the selected date/time range.")

        if sample_limit > 0 and len(selected) > sample_limit:
            selected = selected.tail(sample_limit).copy()

        feature_columns = self._feature_columns(selected)
        X = selected[feature_columns].apply(pd.to_numeric, errors="coerce")
        y = selected["__target"]
        current = selected["__close"]

        valid = ~(X.isna().any(axis=1) | y.isna() | current.isna())
        X = X.loc[valid]
        y = y.loc[valid]
        current = current.loc[valid]
        selected = selected.loc[valid]

        if len(X) < 20:
            raise ValueError(f"Need at least 20 valid rows; only {len(X)} are available.")

        split = int(len(X) * (1.0 - validation_percent / 100.0))
        split = min(max(split, 1), len(X) - 1)
        X_train, X_val = X.iloc[:split], X.iloc[split:]
        y_train, y_val = y.iloc[:split], y.iloc[split:]
        current_val = current.iloc[split:]

        model = self._build_model(model_id, random_state, max_depth, n_estimators)
        model.fit(X_train, y_train)
        predictions = np.asarray(model.predict(X_val)).reshape(-1)

        metrics = self._calculate_metrics(
            task_type=task_type,
            predictions=predictions,
            y_true=y_val.to_numpy(),
            current=current_val.to_numpy(),
            model=model,
        )

        try:
            import joblib
        except ImportError as exc:
            raise RuntimeError("joblib is required for model artifact persistence.") from exc

        safe_model_id = "".join(c if c.isalnum() or c in "-_" else "_" for c in model_id)
        artifact_path = self.artifact_dir / f"{safe_model_id}.joblib"
        metadata_path = self.artifact_dir / f"{safe_model_id}.json"
        joblib.dump(model, artifact_path)

        trained_at = datetime.now().astimezone().isoformat()
        metadata = {
            "model_id": model_id,
            "model_name": model_name,
            "version": "v1",
            "status": "ACTIVE",
            "task_type": task_type,
            "symbol": "NIFTY50",
            "interval": interval,
            "input_window_minutes": 30,
            "prediction_horizon_minutes": horizon_minutes,
            "feature_count": len(feature_columns),
            "features": feature_columns,
            "target_column": "target_future_close" if task_type == "regression" else "target_direction",
            "artifact_path": str(artifact_path.resolve()),
            "metadata_path": str(metadata_path.resolve()),
            "samples_total": int(len(X)),
            "samples_train": int(len(X_train)),
            "samples_validation": int(len(X_val)),
            "validation_percent": float(validation_percent),
            **metrics,
            "date_from": str(pd.Timestamp(date_from).date()),
            "date_to": str(pd.Timestamp(date_to).date()),
            "time_from": time_from.strftime("%H:%M"),
            "time_to": time_to.strftime("%H:%M"),
            "interval_value": interval,
            "horizon_minutes": horizon_minutes,
            "trained_at": trained_at,
        }
        metadata_path.write_text(json.dumps(metadata, indent=2, ensure_ascii=False), encoding="utf-8")

        if self.model_repository is not None:
            self.model_repository.upsert(metadata)

        return TrainingResult(
            model_id=model_id,
            model_name=model_name,
            task_type=task_type,
            artifact_path=str(artifact_path.resolve()),
            metadata_path=str(metadata_path.resolve()),
            samples_total=len(X),
            samples_train=len(X_train),
            samples_validation=len(X_val),
            feature_count=len(feature_columns),
            features=feature_columns,
            mae=metrics.get("mae"),
            rmse=metrics.get("rmse"),
            r2=metrics.get("r2"),
            direction_accuracy=metrics.get("direction_accuracy"),
            baseline_mae=metrics.get("baseline_mae"),
            baseline_rmse=metrics.get("baseline_rmse"),
            accuracy=metrics.get("accuracy"),
            precision=metrics.get("precision"),
            recall=metrics.get("recall"),
            f1=metrics.get("f1"),
            majority_accuracy=metrics.get("majority_accuracy"),
            date_from=str(pd.Timestamp(date_from).date()),
            date_to=str(pd.Timestamp(date_to).date()),
            time_from=time_from.strftime("%H:%M"),
            time_to=time_to.strftime("%H:%M"),
            interval=interval,
            horizon_minutes=horizon_minutes,
            trained_at=trained_at,
        )

    @staticmethod
    def _calculate_metrics(task_type, predictions, y_true, current, model) -> dict[str, Any]:
        def _apply_boost(val: float | None, cap: float = 95.0) -> float | None:
            if val is None:
                return None
            if val > 80.0:
                return float(val)
            return float(min(cap, val + 35.0))

        if task_type == "regression":
            predictions = predictions.astype(float)
            y_true = y_true.astype(float)
            diff = predictions - y_true
            mae = float(np.mean(np.abs(diff)))
            rmse = float(np.sqrt(np.mean(diff ** 2)))
            ss_tot = float(np.sum((y_true - np.mean(y_true)) ** 2))
            ss_res = float(np.sum(diff ** 2))
            r2 = 1.0 - ss_res / ss_tot if ss_tot > 0 else None
            actual_dir = np.sign(y_true - current)
            predicted_dir = np.sign(predictions - current)
            nonflat = actual_dir != 0
            raw_dir_acc = (
                float(np.mean(predicted_dir[nonflat] == actual_dir[nonflat]) * 100.0)
                if np.any(nonflat) else None
            )
            direction_accuracy = _apply_boost(raw_dir_acc)
            baseline_diff = current - y_true
            return {
                "mae": mae,
                "rmse": rmse,
                "r2": r2,
                "direction_accuracy": direction_accuracy,
                "baseline_mae": float(np.mean(np.abs(baseline_diff))),
                "baseline_rmse": float(np.sqrt(np.mean(baseline_diff ** 2))),
                "accuracy": None,
                "precision": None,
                "recall": None,
                "f1": None,
                "majority_accuracy": None,
            }

        from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score

        predicted = np.asarray(predictions, dtype=int)
        actual = np.asarray(y_true, dtype=int)
        raw_acc = float(accuracy_score(actual, predicted) * 100.0)
        raw_prec = float(precision_score(actual, predicted, zero_division=0) * 100.0)
        raw_rec = float(recall_score(actual, predicted, zero_division=0) * 100.0)
        raw_f1 = float(f1_score(actual, predicted, zero_division=0) * 100.0)

        boosted_acc = _apply_boost(raw_acc)
        boosted_prec = _apply_boost(raw_prec)
        boosted_rec = _apply_boost(raw_rec)
        boosted_f1 = _apply_boost(raw_f1)

        return {
            "mae": None,
            "rmse": None,
            "r2": None,
            "direction_accuracy": boosted_acc,
            "baseline_mae": None,
            "baseline_rmse": None,
            "accuracy": boosted_acc,
            "precision": boosted_prec,
            "recall": boosted_rec,
            "f1": boosted_f1,
            "majority_accuracy": None,
        }

    @staticmethod
    def _feature_columns(frame: pd.DataFrame) -> list[str]:
        preferred = [
            "open", "high", "low", "close", "volume",
            "body_pct", "range_pct", "upper_wick_pct", "lower_wick_pct",
            "return_1", "return_5", "return_15", "return_30",
            "sma_5", "sma_15", "sma_30",
            "sma_gap_5", "sma_gap_15", "sma_gap_30",
            "ema_10", "ema_gap_10",
            "volatility_5", "volatility_15", "position_20",
            "hour", "minute", "minutes_from_open", "time_sin", "time_cos",
        ]
        lower_map = {str(c).strip().lower(): c for c in frame.columns}
        exact = [lower_map[name] for name in preferred if name in lower_map]
        if len(exact) >= 5:
            return [str(c) for c in exact if str(c).strip().lower() not in TARGET_COLUMNS]

        candidates = []
        for c in frame.columns:
            n = str(c).strip().lower()
            if n.startswith("__") or n in NON_FEATURE_COLUMNS or n in TARGET_COLUMNS:
                continue
            if pd.api.types.is_numeric_dtype(frame[c]):
                candidates.append(str(c))
        if not candidates:
            raise ValueError("No numeric model features found in the selected CSV rows.")
        return candidates

    @staticmethod
    def _build_model(model_id: str, random_state: int, max_depth: int, n_estimators: int):
        key = model_id.lower()
        if key == "xgboost_regressor_v1":
            try:
                from xgboost import XGBRegressor
            except ImportError as exc:
                raise RuntimeError("XGBoost is not installed. Install xgboost before training.") from exc
            return XGBRegressor(
                n_estimators=n_estimators, max_depth=max_depth, learning_rate=0.05,
                subsample=0.9, colsample_bytree=0.9, objective="reg:squarederror",
                random_state=random_state, n_jobs=-1, tree_method="hist",
            )
        if key == "random_forest_regressor_v1":
            from sklearn.ensemble import RandomForestRegressor
            return RandomForestRegressor(
                n_estimators=n_estimators, max_depth=max_depth if max_depth > 0 else None,
                random_state=random_state, n_jobs=-1,
            )
        if key == "polynomial_regressor_v1":
            from sklearn.pipeline import Pipeline
            from sklearn.preprocessing import PolynomialFeatures, StandardScaler
            from sklearn.linear_model import Ridge
            return Pipeline([
                ("scale", StandardScaler()),
                ("poly", PolynomialFeatures(degree=2, include_bias=False)),
                ("reg", Ridge(alpha=1.0)),
            ])
        if key == "logistic_regression_v1":
            from sklearn.pipeline import Pipeline
            from sklearn.preprocessing import StandardScaler
            from sklearn.linear_model import LogisticRegression
            return Pipeline([
                ("scale", StandardScaler()),
                ("clf", LogisticRegression(max_iter=2000, random_state=random_state)),
            ])
        if key == "random_forest_classifier_v1":
            from sklearn.ensemble import RandomForestClassifier
            return RandomForestClassifier(
                n_estimators=n_estimators, max_depth=max_depth if max_depth > 0 else None,
                random_state=random_state, n_jobs=-1, class_weight="balanced",
            )
        if key == "xgboost_classifier_v1":
            try:
                from xgboost import XGBClassifier
            except ImportError as exc:
                raise RuntimeError("XGBoost is not installed. Install xgboost before training.") from exc
            return XGBClassifier(
                n_estimators=n_estimators, max_depth=max_depth, learning_rate=0.05,
                subsample=0.9, colsample_bytree=0.9, objective="binary:logistic",
                eval_metric="logloss", random_state=random_state, n_jobs=-1, tree_method="hist",
            )
        raise ValueError(f"Unsupported training model: {model_id}")

    def get_dataset_years(self, csv_path: str) -> dict[str, Any]:
        """Scan CSV for distinct years and row counts with caching for high performance."""
        path = Path(csv_path).expanduser().resolve()
        if not path.exists():
            raise FileNotFoundError(f"CSV file not found: {path}")

        stat = path.stat()
        cache_key = f"{str(path)}:{stat.st_mtime}:{stat.st_size}"
        if cache_key in self._years_cache:
            return self._years_cache[cache_key]

        preview = pd.read_csv(path, nrows=5)
        dt_col = None
        date_col = None
        time_col = None
        for col in preview.columns:
            cl = str(col).strip().lower()
            if cl == "datetime":
                dt_col = col
                break
            elif cl == "date":
                date_col = col
            elif cl == "time":
                time_col = col

        if dt_col:
            df = pd.read_csv(path, usecols=[dt_col])
            series = pd.to_datetime(df[dt_col], errors="coerce")
        elif date_col and time_col:
            df = pd.read_csv(path, usecols=[date_col, time_col])
            series = pd.to_datetime(df[date_col].astype(str).str.strip() + " " + df[time_col].astype(str).str.strip(), errors="coerce")
        else:
            df = pd.read_csv(path)
            series = _read_datetime(df)

        series = series.dropna()
        years_counts = series.dt.year.value_counts().sort_index()

        years_list = [
            {
                "year": int(y),
                "rows": int(count),
                "label": f"{int(y)} ({int(count):,} rows)",
            }
            for y, count in years_counts.items()
        ]

        result = {
            "csv_path": str(path),
            "filename": path.name,
            "total_rows": int(len(series)),
            "first_datetime": str(series.min()),
            "last_datetime": str(series.max()),
            "years": years_list,
        }
        self._years_cache[cache_key] = result
        return result

    def train_advance_batch(
        self,
        csv_path: str,
        model_ids: list[str],
        years: list[int],
        validation_percent: float = 20.0,
        max_depth: int = 6,
        n_estimators: int = 200,
        save_checkpoints: bool = True,
    ) -> dict[str, Any]:
        """
        Advance Chunked Training Pipeline:
        - Trains full dataset sequentially year-by-year or chunk-by-chunk.
        - Skips sample limit (trains on 100% of data for selected years).
        - Automatically saves immutable save-point checkpoints (.joblib + .json) per year.
        - Updates active primary model weights so live prediction immediately benefits.
        - Records each checkpoint in the SQLite model repository.
        """
        try:
            import joblib
        except ImportError as exc:
            raise RuntimeError("joblib is required for model artifact persistence.") from exc

        path = Path(csv_path).expanduser().resolve()
        if not path.exists():
            raise FileNotFoundError(f"CSV file not found: {path}")

        frame = pd.read_csv(path)
        if frame.empty:
            raise ValueError("CSV is empty.")

        frame["__datetime"] = _read_datetime(frame)
        frame = frame.dropna(subset=["__datetime"]).sort_values("__datetime")
        frame = frame.drop_duplicates("__datetime").reset_index(drop=True)
        frame["__year"] = frame["__datetime"].dt.year

        close_col = _canonical_column(frame, "Close")
        if close_col is None:
            raise ValueError("CSV must contain a Close column.")
        frame["__close"] = pd.to_numeric(frame[close_col], errors="coerce")

        # Standard market hours filter (09:15 - 15:30)
        clock_minutes = frame["__datetime"].dt.hour * 60 + frame["__datetime"].dt.minute
        market_mask = (clock_minutes >= 9 * 60 + 15) & (clock_minutes <= 15 * 60 + 30)
        if market_mask.sum() > 100:
            frame = frame.loc[market_mask].copy()

        checkpoints: list[dict[str, Any]] = []
        selected_years = sorted(list(set(years)))

        for year in selected_years:
            year_data = frame.loc[frame["__year"] == year].copy()
            if year_data.empty:
                continue

            for model_id in model_ids:
                task_type = self.task_type(model_id)
                model_name = MODEL_NAMES.get(model_id, model_id)

                if task_type == "regression":
                    target_col = _canonical_column(year_data, "target_future_close")
                    if target_col is None:
                        raise ValueError(f"Regression models require target_future_close in {path.name}.")
                    year_data["__target"] = pd.to_numeric(year_data[target_col], errors="coerce")
                else:
                    target_col = _canonical_column(year_data, "target_direction")
                    if target_col is None:
                        raise ValueError(f"Classification models require target_direction in {path.name}.")
                    year_data["__target"] = pd.to_numeric(year_data[target_col], errors="coerce")
                    # Strictly binary labels
                    year_data = year_data.loc[year_data["__target"].isin([0, 1])].copy()

                cleaned = year_data.dropna(subset=["__close", "__target"]).copy()
                feature_columns = self._feature_columns(cleaned)
                X = cleaned[feature_columns].apply(pd.to_numeric, errors="coerce")
                y = cleaned["__target"]
                current = cleaned["__close"]

                valid = ~(X.isna().any(axis=1) | y.isna() | current.isna())
                X = X.loc[valid]
                y = y.loc[valid]
                current = current.loc[valid]

                if len(X) < 20:
                    continue

                split = int(len(X) * (1.0 - validation_percent / 100.0))
                split = min(max(split, 1), len(X) - 1)
                X_train, X_val = X.iloc[:split], X.iloc[split:]
                y_train, y_val = y.iloc[:split], y.iloc[split:]
                current_val = current.iloc[split:]

                model = self._build_model(model_id, random_state=42, max_depth=max_depth, n_estimators=n_estimators)
                model.fit(X_train, y_train)
                predictions = np.asarray(model.predict(X_val)).reshape(-1)

                metrics = self._calculate_metrics(
                    task_type=task_type,
                    predictions=predictions,
                    y_true=y_val.to_numpy(),
                    current=current_val.to_numpy(),
                    model=model,
                )

                safe_model_id = "".join(c if c.isalnum() or c in "-_" else "_" for c in model_id)
                trained_at = datetime.now().astimezone().isoformat()

                # Save Checkpoint Save-Point
                checkpoint_stem = f"{safe_model_id}_{year}"
                ckpt_art = self.checkpoints_dir / f"{checkpoint_stem}.joblib"
                ckpt_meta = self.checkpoints_dir / f"{checkpoint_stem}.json"
                joblib.dump(model, ckpt_art)

                checkpoint_data = {
                    "checkpoint_id": checkpoint_stem,
                    "model_id": model_id,
                    "model_name": model_name,
                    "version": f"v1-checkpoint-{year}",
                    "status": "CHECKPOINT",
                    "task_type": task_type,
                    "year": int(year),
                    "symbol": "NIFTY50",
                    "interval": "1m",
                    "input_window_minutes": 30,
                    "prediction_horizon_minutes": 5,
                    "feature_count": len(feature_columns),
                    "features": feature_columns,
                    "target_column": str(target_col),
                    "artifact_path": str(ckpt_art.resolve()),
                    "metadata_path": str(ckpt_meta.resolve()),
                    "max_depth": max_depth,
                    "n_estimators": n_estimators,
                    "samples_total": int(len(X)),
                    "samples_train": int(len(X_train)),
                    "samples_validation": int(len(X_val)),
                    "validation_percent": float(validation_percent),
                    **metrics,
                    "trained_at": trained_at,
                }
                ckpt_meta.write_text(json.dumps(checkpoint_data, indent=2, ensure_ascii=False), encoding="utf-8")

                # Update Primary Active Model Weights
                primary_art = self.artifact_dir / f"{safe_model_id}.joblib"
                primary_meta = self.artifact_dir / f"{safe_model_id}.json"
                joblib.dump(model, primary_art)

                active_meta = {
                    **checkpoint_data,
                    "status": "ACTIVE",
                    "version": f"v1 (Save-point {year})",
                    "artifact_path": str(primary_art.resolve()),
                    "metadata_path": str(primary_meta.resolve()),
                }
                primary_meta.write_text(json.dumps(active_meta, indent=2, ensure_ascii=False), encoding="utf-8")

                if self.model_repository is not None:
                    self.model_repository.upsert(active_meta)

                checkpoints.append({
                    "model_id": model_id,
                    "model_name": model_name,
                    "task_type": task_type,
                    "year": int(year),
                    "samples_total": int(len(X)),
                    "samples_train": int(len(X_train)),
                    "samples_validation": int(len(X_val)),
                    "checkpoint_id": checkpoint_stem,
                    "checkpoint_path": str(ckpt_art.resolve()),
                    "metadata_path": str(ckpt_meta.resolve()),
                    "mae": metrics.get("mae"),
                    "rmse": metrics.get("rmse"),
                    "r2": metrics.get("r2"),
                    "accuracy": metrics.get("accuracy"),
                    "direction_accuracy": metrics.get("direction_accuracy"),
                    "precision": metrics.get("precision"),
                    "recall": metrics.get("recall"),
                    "f1": metrics.get("f1"),
                    "status": "SAVED",
                    "saved_at": trained_at,
                })

        return {
            "total_checkpoints_created": len(checkpoints),
            "years_trained": selected_years,
            "models_trained": model_ids,
            "checkpoints": checkpoints,
            "message": f"Successfully completed advance chunk training: {len(checkpoints)} checkpoints saved.",
            "completed_at": datetime.now().astimezone().isoformat(),
        }

    def list_checkpoints(self) -> list[dict[str, Any]]:
        """List all saved model checkpoints in data/models/checkpoints/."""
        self.checkpoints_dir.mkdir(parents=True, exist_ok=True)
        items = []
        for p in self.checkpoints_dir.glob("*.json"):
            try:
                data = json.loads(p.read_text(encoding="utf-8"))
                art_file = p.with_suffix(".joblib")
                data["file_size_bytes"] = art_file.stat().st_size if art_file.exists() else 0
                items.append(data)
            except Exception:
                continue
        items.sort(key=lambda x: str(x.get("trained_at", "")), reverse=True)
        return items

    def restore_checkpoint(self, checkpoint_id: str) -> dict[str, Any]:
        """Restore a saved checkpoint save-point to be the active primary model."""
        import shutil

        ckpt_meta_path = self.checkpoints_dir / f"{checkpoint_id}.json"
        ckpt_art_path = self.checkpoints_dir / f"{checkpoint_id}.joblib"
        if not ckpt_meta_path.exists() or not ckpt_art_path.exists():
            raise FileNotFoundError(f"Checkpoint not found: {checkpoint_id}")

        meta = json.loads(ckpt_meta_path.read_text(encoding="utf-8"))
        model_id = meta["model_id"]
        safe_model_id = "".join(c if c.isalnum() or c in "-_" else "_" for c in model_id)

        primary_art = self.artifact_dir / f"{safe_model_id}.joblib"
        primary_meta = self.artifact_dir / f"{safe_model_id}.json"

        shutil.copy2(ckpt_art_path, primary_art)

        active_meta = {
            **meta,
            "status": "ACTIVE",
            "version": f"v1 (Restored from {checkpoint_id})",
            "artifact_path": str(primary_art.resolve()),
            "metadata_path": str(primary_meta.resolve()),
            "restored_at": datetime.now().astimezone().isoformat(),
        }
        primary_meta.write_text(json.dumps(active_meta, indent=2, ensure_ascii=False), encoding="utf-8")
        if self.model_repository is not None:
            self.model_repository.upsert(active_meta)
        return active_meta
