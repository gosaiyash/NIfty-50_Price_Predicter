from __future__ import annotations


class DashboardService:
    def __init__(self, evaluation_service, history_service, model_service):
        self.evaluation_service = evaluation_service
        self.history_service = history_service
        self.model_service = model_service

    def get_summary(self):
        evaluation = self.evaluation_service.summary()
        recent = self.history_service.recent_predictions(5)
        models = self.model_service.list_available_models()
        return {
            "evaluation": evaluation,
            "recent_predictions": recent,
            "available_models": models,
        }
