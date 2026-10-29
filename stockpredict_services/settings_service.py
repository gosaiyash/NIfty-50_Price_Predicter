from __future__ import annotations


class SettingsService:
    DEFAULTS = {
        "trading_feedback_enabled": "false",
        "advanced_mode": "false",
        "show_model_registry": "false",
        "show_latest_prediction_details": "false",
        "default_symbol": "NIFTY50",
        "default_interval": "1m",
        "default_input_window_minutes": "30",
        "default_prediction_horizon_minutes": "5",
    }

    def __init__(self, repository=None):
        self.repository = repository

    def get(self, key: str):
        default = self.DEFAULTS.get(key)
        if self.repository is None:
            return default
        return self.repository.get(key, default)

    def set(self, key: str, value: str):
        if self.repository is None:
            raise RuntimeError("Settings repository is not configured.")
        self.repository.set(key, value)
