from __future__ import annotations


class PredictionService:
    def __init__(self, live_prediction_service=None):
        self.live_prediction_service = live_prediction_service

    def predict_live(self, request, now=None):
        if self.live_prediction_service is None:
            raise RuntimeError("Live prediction service is not configured.")
        return self.live_prediction_service.create_prediction(request, now=now)

    def evaluate_pending(self, now=None):
        if self.live_prediction_service is None:
            raise RuntimeError("Live prediction service is not configured.")
        return self.live_prediction_service.evaluate_pending(now=now)
