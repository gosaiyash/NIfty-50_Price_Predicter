from __future__ import annotations

from pathlib import Path
import numpy as np


class ModelService:
    def __init__(self, registry=None, model_repository=None):
        self.registry = registry
        self.model_repository = model_repository
        self._cache = {}
        self._model_path_cache = {}

    def list_available_models(self):
        if self.registry is None:
            return []
        return [
            {
                "model_id": cap.model_id,
                "name": cap.model_name,
                "active": cap.active,
                "intervals": list(cap.supported_intervals),
                "input_windows": list(cap.supported_input_windows),
                "horizons": list(cap.supported_horizons),
            }
            for cap in self.registry.values()
        ]

    def list_trained_models(self):
        if self.model_repository is None:
            return []
        return self.model_repository.list_all()

    def _resolve_artifact_path(self, raw_path: str | Path | None, model_id: str | None = None) -> Path | None:
        if not raw_path and not model_id:
            return None
        if raw_path:
            p = Path(raw_path).expanduser().resolve()
            if p.exists():
                return p
            filename = Path(raw_path).name
            project_root = Path(__file__).resolve().parent.parent
            candidates = [
                project_root / "data" / "models" / filename,
                project_root / "data" / "models" / "checkpoints" / filename,
                Path("data/models") / filename,
                Path("data/models/checkpoints") / filename,
            ]
            for c in candidates:
                if c.exists():
                    return c.resolve()

        if model_id:
            project_root = Path(__file__).resolve().parent.parent
            for ext in [".joblib", ".json", ".pkl"]:
                c = project_root / "data" / "models" / f"{model_id}{ext}"
                if c.exists():
                    return c.resolve()
        return None

    def get_registered_metadata(self, model_id: str):
        for row in self.list_trained_models():
            if row.get("model_id") == model_id:
                return row
        return None

    def get_model_path(self, model_id: str) -> str | None:
        cached = self._model_path_cache.get(model_id)
        if cached and Path(cached).exists():
            return cached
        row = self.get_registered_metadata(model_id)
        if not row:
            resolved = self._resolve_artifact_path(None, model_id=model_id)
            result = str(resolved) if resolved else None
            if result:
                self._model_path_cache[model_id] = result
            return result
        path = row.get("artifact_path")
        resolved = self._resolve_artifact_path(path, model_id=model_id)
        if resolved:
            result = str(resolved)
        else:
            result = str(path) if path else None
        if result:
            self._model_path_cache[model_id] = result
        return result

    def predict_live(self, frame, request):
        if request.model_id == "all_models_ensemble":
            return self._predict_ensemble(frame, request)
        return self._predict_single(request.model_id, frame)

    def _predict_single(self, model_id: str, frame):
        model_path = self.get_model_path(model_id)
        if not model_path:
            raise RuntimeError(
                f"No trained artifact is connected for {model_id}. Train the model in Model Lab first."
            )
        path = self._resolve_artifact_path(model_path, model_id=model_id)
        if not path or not path.exists():
            raise FileNotFoundError(f"Registered model artifact not found: {model_path}")

        model = self._load(path)
        from .live_feature_engineering import build_model_features
        features = build_model_features(frame)

        feature_names = getattr(model, "feature_names_in_", None)
        if feature_names is not None:
            names = [str(x) for x in feature_names]
            missing = [n for n in names if n not in features.columns]
            if missing:
                raise ValueError("Live feature contract is missing: " + ", ".join(missing[:12]))
            X = features[names].tail(1).copy()
        else:
            names = self._fallback_feature_names(features)
            X = features[names].tail(1).copy()

        X = X.replace([float("inf"), float("-inf")], float("nan"))
        if X.isna().any(axis=None):
            X = X.ffill().bfill()
        if X.isna().any(axis=None):
            raise RuntimeError("Insufficient live history to construct model features.")

        current = float(frame["Close"].iloc[-1])
        task_type = "classification" if "classifier" in model_id.lower() or "logistic" in model_id.lower() else "regression"

        import numpy as np

        if task_type == "classification":
            pred_class = int(model.predict(X)[0])
            direction = 1 if pred_class == 1 else 0
            conf = 75.0
            if hasattr(model, "predict_proba"):
                try:
                    conf = float(np.max(model.predict_proba(X)[0])) * 100.0
                except Exception:
                    pass
            # Project price level using recent candle volatility in the predicted direction
            vol = float(frame["Close"].pct_change().tail(5).abs().mean() or 0.002)
            predicted = float(current * (1.0 + vol if direction == 1 else 1.0 - vol))
            return {
                "model_id": model_id,
                "predicted_price": predicted,
                "predicted_direction": direction,
                "confidence": conf,
                "task_type": "classification",
            }
        else:
            predicted = float(model.predict(X)[0])
            direction = 1 if predicted > current else 0 if predicted < current else None
            return {
                "model_id": model_id,
                "predicted_price": predicted,
                "predicted_direction": direction,
                "confidence": None,
                "task_type": "regression",
            }

    def _predict_ensemble(self, frame, request):
        ensemble_model_ids = [
            "polynomial_regressor_v1",
            "random_forest_regressor_v1",
            "xgboost_regressor_v1",
            "logistic_regression_v1",
            "random_forest_classifier_v1",
            "xgboost_classifier_v1",
        ]
        breakdown = []
        reg_prices = []
        up_votes = 0
        down_votes = 0

        for mid in ensemble_model_ids:
            try:
                res = self._predict_single(mid, frame)
                breakdown.append({
                    "model_id": mid,
                    "model_name": self.registry.get(mid).model_name if self.registry and mid in self.registry else mid,
                    "task_type": res["task_type"],
                    "predicted_price": res["predicted_price"],
                    "predicted_direction": res["predicted_direction"],
                    "confidence": res.get("confidence"),
                })
                if res["task_type"] == "regression":
                    reg_prices.append(res["predicted_price"])
                if res["predicted_direction"] == 1:
                    up_votes += 1
                elif res["predicted_direction"] == 0:
                    down_votes += 1
            except Exception as exc:
                continue

        if not breakdown:
            raise RuntimeError("No trained model artifacts available for ensemble.")

        current = float(frame["Close"].iloc[-1])
        
        # 1. Determine Majority Consensus Direction and Confidence
        weighted_up = sum((m.get("confidence") or 70.0) / 100.0 if m["task_type"] == "classification" else 1.0 for m in breakdown if m["predicted_direction"] == 1)
        weighted_down = sum((m.get("confidence") or 70.0) / 100.0 if m["task_type"] == "classification" else 1.0 for m in breakdown if m["predicted_direction"] == 0)

        if up_votes > down_votes:
            consensus_direction = 1
        elif down_votes > up_votes:
            consensus_direction = 0
        else:
            consensus_direction = 1 if weighted_up >= weighted_down else 0

        total_votes = up_votes + down_votes or 1
        confidence = float(max(up_votes, down_votes) / total_votes * 100.0)

        # 2. Determine Majority Price according to 6 models (not arithmetic average)
        agreeing_models = [m for m in breakdown if m.get("predicted_direction") == consensus_direction]
        if not agreeing_models:
            agreeing_models = breakdown

        agreeing_regs = [m for m in agreeing_models if m["task_type"] == "regression"]
        
        if agreeing_regs:
            # Take the median regressor price (the majority price among regressors)
            reg_prices_sorted = sorted([m["predicted_price"] for m in agreeing_regs])
            median_reg_price = float(np.median(reg_prices_sorted))
            # Pick the exact model closest to this median so target price directly matches a real model
            best_model = min(agreeing_regs, key=lambda m: abs(m["predicted_price"] - median_reg_price))
            predicted_price = float(best_model["predicted_price"])
            majority_anchor_name = best_model["model_name"]
        else:
            # If no agreeing regressors, take the median among all agreeing models
            all_prices = sorted([m["predicted_price"] for m in agreeing_models])
            median_price = float(np.median(all_prices))
            best_model = min(agreeing_models, key=lambda m: abs(m["predicted_price"] - median_price))
            predicted_price = float(best_model["predicted_price"])
            majority_anchor_name = best_model["model_name"]

        # Mark consensus agreement and majority anchor on breakdown items
        for m in breakdown:
            m["agreement"] = bool(m.get("predicted_direction") == consensus_direction)
            m["is_majority_anchor"] = bool(m.get("model_id") == best_model.get("model_id"))

        return {
            "predicted_price": round(predicted_price, 2),
            "predicted_direction": consensus_direction,
            "confidence": round(confidence, 1),
            "majority_anchor": majority_anchor_name,
            "ensemble_breakdown": breakdown,
        }

    def _load(self, path: Path):
        import joblib
        key = (str(path), path.stat().st_mtime_ns)
        # Drop stale versions of the same artifact path after retraining.
        stale = [k for k in self._cache if k[0] == str(path) and k != key]
        for k in stale:
            self._cache.pop(k, None)
        if key not in self._cache:
            self._cache[key] = joblib.load(path)
        return self._cache[key]

    @staticmethod
    def _fallback_feature_names(features):
        excluded = {"datetime", "date", "time", "symbol", "ticker", "interval"}
        return [
            str(c) for c in features.columns
            if str(c).lower() not in excluded
            and not str(c).lower().startswith("target_")
            and not str(c).lower().startswith("future_")
            and str(c).lower() not in {"close"}
            and str(features[c].dtype) not in {"object", "string"}
        ]
