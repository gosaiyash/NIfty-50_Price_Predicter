from datetime import datetime, timedelta
from pathlib import Path
import tempfile

from stockpredict_live.contracts import LivePredictionRequest, LivePredictionRecord
from stockpredict_storage.database import Database
from stockpredict_storage.repositories import (
    ModelRepository,
    PredictionRepository,
    FeedbackRepository,
    SettingsRepository,
)


def main():
    with tempfile.TemporaryDirectory() as td:
        db = Database(Path(td) / "stockpredict.db")
        db.initialize()

        models = ModelRepository(db)
        models.upsert({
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
        assert len(models.list_all()) == 1

        request = LivePredictionRequest(
            symbol="NIFTY50",
            interval="1m",
            input_window_minutes=30,
            prediction_horizon_minutes=5,
            model_id="xgboost_regressor_v1",
        )
        now = datetime(2026, 1, 1, 10, 0)
        record = LivePredictionRecord(
            prediction_id="pred_test_001",
            request=request,
            prediction_time=now,
            target_time=now + timedelta(minutes=5),
            input_start=now - timedelta(minutes=29),
            input_end=now,
            predicted_price=100.0,
        )

        predictions = PredictionRepository(db)
        predictions.insert(record)
        assert len(predictions.pending()) == 1

        record.status = "EVALUATED"
        record.actual_price = 102.0
        record.price_error = 2.0
        record.price_error_pct = 2.0 / 102.0 * 100
        record.direction_correct = True
        record.evaluated_at = now + timedelta(minutes=6)
        predictions.update_evaluation(record)

        summary = predictions.summary()
        assert summary["total_predictions"] == 1
        assert summary["evaluated_predictions"] == 1
        assert summary["correct_direction_predictions"] == 1
        assert abs(summary["live_direction_accuracy"] - 100.0) < 1e-9

        feedback = FeedbackRepository(db)
        feedback.save("pred_test_001", enabled=True, correct=True, actual_price=102.0)

        settings = SettingsRepository(db)
        settings.set("trading_feedback_enabled", "false")
        assert settings.get("trading_feedback_enabled") == "false"

        assert len(predictions.recent(10)) == 1

    print("All Phase 9 storage tests passed.")


if __name__ == "__main__":
    main()
