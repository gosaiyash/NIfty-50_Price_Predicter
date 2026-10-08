from __future__ import annotations
from dataclasses import dataclass

from stockpredict_services.data_service import DataService
from stockpredict_services.model_service import ModelService
from stockpredict_services.prediction_service import PredictionService
from stockpredict_services.evaluation_service import EvaluationService
from stockpredict_services.history_service import HistoryService
from stockpredict_services.settings_service import SettingsService


@dataclass
class ApplicationServices:
    data: DataService
    models: ModelService
    predictions: PredictionService
    evaluation: EvaluationService
    history: HistoryService
    settings: SettingsService


def build_services(
    data_service,
    model_service,
    prediction_service,
    evaluation_service,
    history_service,
    settings_service,
) -> ApplicationServices:
    return ApplicationServices(
        data=data_service,
        models=model_service,
        predictions=prediction_service,
        evaluation=evaluation_service,
        history=history_service,
        settings=settings_service,
    )
