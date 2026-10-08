from __future__ import annotations
from pathlib import Path

from stockpredict_live.provider import YFinanceProvider
from stockpredict_live.service import LivePredictionService
from stockpredict_live.registry import MODEL_CAPABILITIES
from stockpredict_storage.database import Database
from stockpredict_storage.repositories import (
    ModelRepository,
    PredictionRepository,
    SettingsRepository,
    FeedbackRepository,
)
from stockpredict_services.data_service import DataService
from stockpredict_services.model_service import ModelService
from stockpredict_services.prediction_service import PredictionService
from stockpredict_services.evaluation_service import EvaluationService
from stockpredict_services.history_service import HistoryService
from stockpredict_services.settings_service import SettingsService
from stockpredict_services.dashboard_service import DashboardService
from stockpredict_services.model_training_service import ModelTrainingService
from stockpredict_services.app import ApplicationServices


def build_application(db_path: str | Path = "data/stockpredict.db"):
    db = Database(db_path)
    db.initialize()

    prediction_repo = PredictionRepository(db)
    settings_repo = SettingsRepository(db)
    model_repo = ModelRepository(db)

    provider = YFinanceProvider()
    data_service = DataService(provider)
    model_service = ModelService(MODEL_CAPABILITIES, model_repository=model_repo)

    live_service = LivePredictionService(
        live_provider=provider,
        target_provider=provider,
        predictor=model_service.predict_live,
        data_delay_buffer_seconds=60,
        user_feedback_enabled=(
            settings_repo.get("trading_feedback_enabled", "false").lower() == "true"
        ),
    )
    prediction_service = PredictionService(live_service)
    evaluation_service = EvaluationService(prediction_repo)
    history_service = HistoryService(prediction_repo)
    settings_service = SettingsService(settings_repo)
    dashboard_service = DashboardService(
        evaluation_service,
        history_service,
        model_service,
    )

    services = ApplicationServices(
        data=data_service,
        models=model_service,
        predictions=prediction_service,
        evaluation=evaluation_service,
        history=history_service,
        settings=settings_service,
    )

    # Attach dashboard service for the Dashboard page without changing the
    # public service dataclass contract from Phase 10.
    services.dashboard = dashboard_service
    services.model_training = ModelTrainingService(model_repository=model_repo, artifact_dir="data/models")
    services.model_repository = model_repo
    services.prediction_repository = prediction_repo
    services.feedback_repository = FeedbackRepository(db)
    from stockpredict_services.historical_test_service import HistoricalTestService
    services.historical_test = HistoricalTestService()
    return services
