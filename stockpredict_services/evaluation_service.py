from __future__ import annotations


class EvaluationService:
    def __init__(self, prediction_repository=None):
        self.prediction_repository = prediction_repository

    def summary(self):
        if self.prediction_repository is None:
            return {
                "total_predictions": 0,
                "evaluated_predictions": 0,
                "pending_predictions": 0,
                "correct_direction_predictions": 0,
                "live_direction_accuracy": None,
            }
        return self.prediction_repository.summary()
