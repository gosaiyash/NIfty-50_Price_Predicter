from __future__ import annotations

from pathlib import Path


class ModelService:
    def __init__(self, registry=None, model_repository=None):
        self.registry = registry
        self.model_repository = model_repository
        self._cache = {}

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

    def get_registered_metadata(self, model_id: str):
        for row in self.list_trained_models():
            if row.get("model_id") == model_id:
                return row
        return None

    def get_model_path(self, model_id: str) -> str | None:
        row = self.get_registered_metadata(model_id)
        if not row:
            return None
        path = row.get("artifact_path")
        return str(path) if path else None

    def predict_live(self, frame, request):
        model_path = self.get_model_path(request.model_id)
        if not model_path:
            raise RuntimeError(
                f"No trained artifact is connected for {request.model_id}. Train the model in Model Lab first."
            )
        path = Path(model_path).expanduser().resolve()
        if not path.exists():
            raise FileNotFoundError(f"Registered model artifact not found: {path}")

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
            # Fill only the latest row using the most recent valid values from
            # the computed rolling series; never fabricate market prices.
            X = X.ffill().bfill()
        if X.isna().any(axis=None):
            raise RuntimeError("Insufficient live history to construct model features.")

        predicted = float(model.predict(X)[0])
        current = float(frame["Close"].iloc[-1])
        direction = 1 if predicted > current else 0 if predicted < current else None
        return {
            "predicted_price": predicted,
            "predicted_direction": direction,
            "confidence": None,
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
