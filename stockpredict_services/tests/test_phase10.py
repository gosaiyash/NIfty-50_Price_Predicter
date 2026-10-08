from datetime import datetime
import tempfile
from pathlib import Path

from stockpredict_live.contracts import LivePredictionRequest
from stockpredict_live.mock import MockLiveProvider, MockPredictor
from stockpredict_live.service import LivePredictionService
from stockpredict_live.registry import MODEL_CAPABILITIES

from stockpredict_storage.database import Database
from stockpredict_storage.repositories import (
    ModelRepository,
    PredictionRepository,
    SettingsRepository,
)

from stockpredict_services.data_service import DataService
from stockpredict_services.model_service import ModelService
from stockpredict_services.prediction_service import PredictionService
from stockpredict_services.evaluation_service import EvaluationService
from stockpredict_services.history_service import HistoryService
from stockpredict_services.settings_service import SettingsService
from stockpredict_services.dashboard_service import DashboardService


def make_frame(start, n=30):
    import pandas as pd
    from datetime import timedelta
    rows = []
    for i in range(n):
        rows.append({
            "datetime": start + timedelta(minutes=i),
            "Open": 100+i,
            "High": 101+i,
            "Low": 99+i,
            "Close": 100+i,
            "Volume": 1000+i,
        })
    return pd.DataFrame(rows)


def main():
    with tempfile.TemporaryDirectory() as td:
        db = Database(Path(td) / "stockpredict.db")
        db.initialize()

        model_repo = ModelRepository(db)
        pred_repo = PredictionRepository(db)
        settings_repo = SettingsRepository(db)

        model_repo.upsert({
            "model_id": "xgboost_regressor_v1",
            "model_name": "XGBoost Regressor",
            "version": "v1",
            "status": "ACTIVE",
            "symbol": "NIFTY50",
            "interval": "1m",
            "input_window_minutes": 30,
            "prediction_horizon_minutes": 5,
            "feature_count": 22,
        })

        frame = make_frame(datetime(2026, 1, 1, 10, 0))
        target_time = datetime(2026, 1, 1, 10, 5)
        provider = MockLiveProvider(frame, {target_time: 140.0})
        live = LivePredictionService(
            provider, provider, MockPredictor(135.0),
            data_delay_buffer_seconds=0,
            user_feedback_enabled=False,
        )

        data = DataService(provider)
        models = ModelService(MODEL_CAPABILITIES)
        predictions = PredictionService(live)
        evaluation = EvaluationService(pred_repo)
        history = HistoryService(pred_repo)
        settings = SettingsService(settings_repo)

        dashboard = DashboardService(evaluation, history, models)

        # service calls
        latest = data.get_latest("NIFTY50", "1m", 30)
        assert len(latest) == 30

        req = LivePredictionRequest(
            symbol="NIFTY50",
            interval="1m",
            input_window_minutes=30,
            prediction_horizon_minutes=5,
            model_id="xgboost_regressor_v1",
        )
        record = predictions.predict_live(req, now=datetime(2026, 1, 1, 10, 0))
        pred_repo.insert(record)

        assert record.status == "PENDING"
        pending = history.pending_predictions()
        assert len(pending) == 1

        evaluation_list = live.evaluate_pending(now=target_time)
        assert len(evaluation_list) == 1
        pred_repo.update_evaluation(record)

        assert evaluation.summary()["evaluated_predictions"] == 1
        assert evaluation.summary()["correct_direction_predictions"] == 1

        settings.set("trading_feedback_enabled", "true")
        assert settings.get("trading_feedback_enabled") == "true"

        summary = dashboard.get_summary()
        assert summary["evaluation"]["total_predictions"] == 1
        assert len(summary["available_models"]) >= 2

    print("All Phase 10 application-service tests passed.")


if __name__ == "__main__":
    main()
