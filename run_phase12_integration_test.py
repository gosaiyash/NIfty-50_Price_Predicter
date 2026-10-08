from pathlib import Path
import tempfile

from stockpredict_app import build_application


def main():
    with tempfile.TemporaryDirectory() as td:
        services = build_application(Path(td) / "stockpredict.db")

        models = services.models.list_available_models()
        assert models, "No model capabilities were exposed."

        summary = services.dashboard.get_summary()
        assert summary["evaluation"]["total_predictions"] == 0
        assert summary["evaluation"]["pending_predictions"] == 0

        default_symbol = services.settings.get("default_symbol")
        default_interval = services.settings.get("default_interval")
        default_window = services.settings.get("default_input_window_minutes")
        default_horizon = services.settings.get("default_prediction_horizon_minutes")

        assert default_symbol == "NIFTY50"
        assert default_interval == "1m"
        assert default_window == "30"
        assert default_horizon == "5"

        # Confirm prediction execution fails safely without a real artifact.
        from stockpredict_live.contracts import LivePredictionRequest
        from stockpredict_live.mock import MockLiveProvider
        import pandas as pd
        from datetime import datetime, timedelta

        rows = []
        start = datetime(2026, 1, 1, 10, 0)
        for i in range(30):
            rows.append({
                "datetime": start + timedelta(minutes=i),
                "Open": 100+i,
                "High": 101+i,
                "Low": 99+i,
                "Close": 100+i,
                "Volume": 1000+i,
            })
        frame = pd.DataFrame(rows)
        services.predictions.live_prediction_service.live_provider = MockLiveProvider(frame, {})
        services.predictions.live_prediction_service.target_provider = MockLiveProvider(frame, {})

        req = LivePredictionRequest(
            symbol="NIFTY50",
            interval="1m",
            input_window_minutes=30,
            prediction_horizon_minutes=5,
            model_id="xgboost_regressor_v1",
        )

        try:
            services.predictions.predict_live(req, now=start)
        except RuntimeError as exc:
            assert "artifact" in str(exc).lower()
        else:
            raise AssertionError(
                "Prediction unexpectedly succeeded without a real model artifact."
            )

    print("All Phase 12 backend/UI integration tests passed.")


if __name__ == "__main__":
    main()
