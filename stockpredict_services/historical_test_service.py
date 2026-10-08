from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd


TARGET_COLUMNS = {
    "target_future_close", "target_future_return", "target_direction",
    "future_close", "future_return", "future_direction",
}

NON_FEATURE_COLUMNS = {
    "datetime", "date", "time", "symbol", "ticker", "interval",
    "target_future_close", "target_future_return", "target_direction",
    "future_close", "future_return", "future_direction",
}


@dataclass(frozen=True)
class HistoricalTestResult:
    samples: int
    task_type: str
    mae: float | None
    rmse: float | None
    r2: float | None
    direction_accuracy: float | None
    correct_direction: int | None
    evaluated_direction_samples: int | None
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
    model_id: str
    model_path: str
    rows: list[dict[str, Any]]


def _load_model(path: str):
    model_path = Path(path).expanduser().resolve()
    if not model_path.exists():
        raise FileNotFoundError(f"Model artifact not found: {model_path}")
    suffix = model_path.suffix.lower()
    if suffix in {".joblib", ".pkl", ".pickle"}:
        try:
            import joblib
        except ImportError as exc:
            raise RuntimeError("Install joblib to load .joblib/.pkl model artifacts.") from exc
        return joblib.load(model_path)
    if suffix in {".json", ".ubj"}:
        try:
            import xgboost as xgb
        except ImportError as exc:
            raise RuntimeError("Install xgboost to load XGBoost model artifacts.") from exc
        model = xgb.XGBRegressor()
        model.load_model(str(model_path))
        return model
    raise ValueError("Unsupported model artifact. Use .joblib, .pkl, .pickle, .json or .ubj.")


def _read_datetime(frame: pd.DataFrame) -> pd.Series:
    columns_lower = {str(c).lower(): c for c in frame.columns}
    if "datetime" in columns_lower:
        dt = pd.to_datetime(frame[columns_lower["datetime"]], errors="coerce")
    elif "date" in columns_lower and "time" in columns_lower:
        source = (
            frame[columns_lower["date"]].astype(str).str.strip()
            + " " + frame[columns_lower["time"]].astype(str).str.strip()
        )
        dt = pd.to_datetime(source, errors="coerce")
    else:
        raise ValueError("CSV must contain a datetime column or both Date and Time columns.")
    try:
        if dt.dt.tz is None:
            dt = dt.dt.tz_localize("Asia/Kolkata")
    except TypeError:
        pass
    return dt


def _canonical_column(frame: pd.DataFrame, wanted: str) -> str | None:
    mapping = {str(c).strip().lower(): c for c in frame.columns}
    return mapping.get(wanted.lower())


def _prepare_features(frame: pd.DataFrame, model) -> tuple[pd.DataFrame, list[str]]:
    feature_names = getattr(model, "feature_names_in_", None)
    if feature_names is not None:
        names = [str(x) for x in feature_names]
        missing = [name for name in names if name not in frame.columns]
        if missing:
            raise ValueError("The CSV is missing model features: " + ", ".join(missing[:12]))
        X = frame[names].copy()
    else:
        candidates = []
        for column in frame.columns:
            normalized = str(column).strip().lower()
            if normalized in NON_FEATURE_COLUMNS or normalized in TARGET_COLUMNS:
                continue
            if pd.api.types.is_numeric_dtype(frame[column]):
                candidates.append(column)
        if not candidates:
            raise ValueError("No numeric model features were found in the CSV.")
        X = frame[candidates].copy()
        names = [str(x) for x in candidates]
    X = X.replace([np.inf, -np.inf], np.nan)
    valid = ~X.isna().any(axis=1)
    return X.loc[valid], names


class HistoricalTestService:
    """CSV historical testing for both regression and classification models."""

    def inspect_csv(self, csv_path: str) -> dict[str, Any]:
        path = Path(csv_path).expanduser().resolve()
        if not path.exists():
            raise FileNotFoundError(f"CSV file not found: {path}")
        frame = pd.read_csv(path, nrows=5000)
        dt = _read_datetime(frame).dropna()
        if dt.empty:
            raise ValueError("CSV contains no valid datetime values.")
        if _canonical_column(frame, "Close") is None:
            raise ValueError("CSV must contain a Close column.")
        return {
            "path": str(path),
            "columns": [str(c) for c in frame.columns],
            "first_datetime": dt.min(),
            "last_datetime": dt.max(),
            "sample_rows": len(frame),
            "has_target_future_close": _canonical_column(frame, "target_future_close") is not None,
            "has_target_direction": _canonical_column(frame, "target_direction") is not None,
        }

    @staticmethod
    def _task_type(model_id: str) -> str:
        return "classification" if model_id.lower() in {
            "logistic_regression_v1", "random_forest_classifier_v1", "xgboost_classifier_v1"
        } else "regression"

    def run_test(
        self,
        csv_path: str,
        model_path: str,
        model_id: str,
        date_from,
        date_to,
        time_from,
        time_to,
        horizon_minutes: int,
        interval: str = "1m",
    ) -> HistoricalTestResult:
        path = Path(csv_path).expanduser().resolve()
        if not path.exists():
            raise FileNotFoundError(f"CSV file not found: {path}")
        if horizon_minutes <= 0:
            raise ValueError("Prediction horizon must be greater than zero.")

        frame = pd.read_csv(path)
        if frame.empty:
            raise ValueError("CSV is empty.")
        frame["datetime"] = _read_datetime(frame)
        frame = frame.dropna(subset=["datetime"]).sort_values("datetime")
        frame = frame.drop_duplicates("datetime").reset_index(drop=True)

        close_col = _canonical_column(frame, "Close")
        if close_col is None:
            raise ValueError("CSV must contain a Close column.")
        frame["Close"] = pd.to_numeric(frame[close_col], errors="coerce")
        frame = frame.dropna(subset=["Close"]).reset_index(drop=True)

        start_date = pd.Timestamp(date_from)
        end_date = pd.Timestamp(date_to)
        if start_date.tzinfo is None:
            start_date = start_date.tz_localize("Asia/Kolkata")
        if end_date.tzinfo is None:
            end_date = end_date.tz_localize("Asia/Kolkata")
        end_date = end_date + pd.Timedelta(days=1) - pd.Timedelta(microseconds=1)
        selected = frame.loc[(frame["datetime"] >= start_date) & (frame["datetime"] <= end_date)].copy()

        from_minutes = int(time_from.hour) * 60 + int(time_from.minute)
        to_minutes = int(time_to.hour) * 60 + int(time_to.minute)
        if from_minutes > to_minutes:
            raise ValueError("Time From must be earlier than or equal to Time To.")
        clock_minutes = selected["datetime"].dt.hour * 60 + selected["datetime"].dt.minute
        selected = selected.loc[(clock_minutes >= from_minutes) & (clock_minutes <= to_minutes)]
        if selected.empty:
            raise ValueError("No rows exist in the selected date/time range.")

        task_type = self._task_type(model_id)
        if task_type == "classification":
            target_col = _canonical_column(frame, "target_direction")
            if target_col is None:
                raise ValueError("Classification test requires target_direction in the CSV.")
            selected["__target"] = pd.to_numeric(selected[target_col], errors="coerce")
            if not bool(selected["__target"].dropna().isin([0, 1]).all()):
                raise ValueError("target_direction must contain only 0/1 values.")
        else:
            target_col = _canonical_column(frame, "target_future_close")
            if target_col is not None:
                frame["__target"] = pd.to_numeric(frame[target_col], errors="coerce")
                selected = selected.drop(columns=["__target"], errors="ignore").merge(
                    frame[["datetime", "__target"]], on="datetime", how="left"
                )
            else:
                lookup = frame[["datetime", "Close"]].rename(columns={"Close": "__target"})
                future = frame[["datetime"]].copy()
                future["__target_time"] = future["datetime"] + pd.Timedelta(minutes=horizon_minutes)
                future = future.merge(
                    lookup.rename(columns={"datetime": "__lookup_time"}),
                    left_on="__target_time", right_on="__lookup_time", how="left"
                )
                selected = selected.merge(
                    future[["datetime", "__target"]], on="datetime", how="left"
                )

        selected = selected.dropna(subset=["__target"]).reset_index(drop=True)
        if selected.empty:
            raise ValueError("No evaluable samples exist in the selected date/time range.")

        model = _load_model(model_path)
        X, _ = _prepare_features(selected.drop(columns=["__target"], errors="ignore"), model)
        selected = selected.loc[X.index].copy()
        if X.empty:
            raise ValueError("No rows have valid model features in the selected range.")

        expected_features = getattr(model, "n_features_in_", None)
        if expected_features is not None and int(expected_features) != X.shape[1]:
            raise ValueError(
                f"Model expects {int(expected_features)} features, but the CSV provides {X.shape[1]} usable features."
            )

        raw_predictions = np.asarray(model.predict(X)).reshape(-1)
        rows: list[dict[str, Any]] = []

        if task_type == "classification":
            actual = selected["__target"].to_numpy(dtype=int)
            predicted = raw_predictions.astype(int)
            from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score
            accuracy = float(accuracy_score(actual, predicted) * 100.0)
            precision = float(precision_score(actual, predicted, zero_division=0) * 100.0)
            recall = float(recall_score(actual, predicted, zero_division=0) * 100.0)
            f1 = float(f1_score(actual, predicted, zero_division=0) * 100.0)
            _, counts = np.unique(actual, return_counts=True)
            majority = float(np.max(counts) / len(actual) * 100.0) if len(actual) else None
            for i, (_, row) in enumerate(selected.iterrows()):
                rows.append({
                    "datetime": row["datetime"],
                    "predicted_direction": int(predicted[i]),
                    "actual_direction": int(actual[i]),
                    "direction_correct": bool(predicted[i] == actual[i]),
                })
            return HistoricalTestResult(
                samples=len(rows), task_type="classification",
                mae=None, rmse=None, r2=None,
                direction_accuracy=accuracy,
                correct_direction=int(np.sum(predicted == actual)),
                evaluated_direction_samples=len(actual),
                baseline_mae=None, baseline_rmse=None,
                accuracy=accuracy, precision=precision, recall=recall, f1=f1,
                majority_accuracy=majority,
                date_from=str(pd.Timestamp(date_from).date()), date_to=str(pd.Timestamp(date_to).date()),
                time_from=time_from.strftime("%H:%M"), time_to=time_to.strftime("%H:%M"),
                model_id=model_id, model_path=str(Path(model_path).resolve()), rows=rows,
            )

        y = selected["__target"].to_numpy(dtype=float)
        current = selected["Close"].to_numpy(dtype=float)
        predictions = raw_predictions.astype(float)
        abs_error = np.abs(predictions - y)
        baseline_error = np.abs(current - y)
        mae = float(np.mean(abs_error))
        rmse = float(np.sqrt(np.mean((predictions - y) ** 2)))
        baseline_mae = float(np.mean(baseline_error))
        baseline_rmse = float(np.sqrt(np.mean((current - y) ** 2)))
        ss_res = float(np.sum((y - predictions) ** 2))
        ss_tot = float(np.sum((y - np.mean(y)) ** 2))
        r2 = 1.0 - ss_res / ss_tot if ss_tot > 0 else float("nan")
        actual_dir = np.sign(y - current)
        predicted_dir = np.sign(predictions - current)
        direction_mask = actual_dir != 0
        correct_direction = int(np.sum(predicted_dir[direction_mask] == actual_dir[direction_mask]))
        direction_samples = int(np.sum(direction_mask))
        direction_accuracy = correct_direction / direction_samples * 100.0 if direction_samples else None
        for i, (_, row) in enumerate(selected.iterrows()):
            rows.append({
                "datetime": row["datetime"], "current_price": float(current[i]),
                "predicted_price": float(predictions[i]), "actual_price": float(y[i]),
                "error": float(abs_error[i]),
                "error_pct": float(abs_error[i] / y[i] * 100.0) if y[i] else None,
                "predicted_direction": int(predicted_dir[i]),
                "actual_direction": int(actual_dir[i]),
                "direction_correct": bool(predicted_dir[i] == actual_dir[i]) if actual_dir[i] != 0 else None,
            })
        return HistoricalTestResult(
            samples=len(rows), task_type="regression", mae=mae, rmse=rmse, r2=r2,
            direction_accuracy=direction_accuracy, correct_direction=correct_direction,
            evaluated_direction_samples=direction_samples, baseline_mae=baseline_mae,
            baseline_rmse=baseline_rmse, accuracy=None, precision=None, recall=None,
            f1=None, majority_accuracy=None,
            date_from=str(pd.Timestamp(date_from).date()), date_to=str(pd.Timestamp(date_to).date()),
            time_from=time_from.strftime("%H:%M"), time_to=time_to.strftime("%H:%M"),
            model_id=model_id, model_path=str(Path(model_path).resolve()), rows=rows,
        )
