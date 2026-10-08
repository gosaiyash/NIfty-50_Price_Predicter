from __future__ import annotations


class HistoryService:
    def __init__(self, prediction_repository=None):
        self.prediction_repository = prediction_repository

    def recent_predictions(self, limit: int = 20):
        if self.prediction_repository is None:
            return []
        return self.prediction_repository.recent(limit)

    def pending_predictions(self):
        if self.prediction_repository is None:
            return []
        return self.prediction_repository.pending()
