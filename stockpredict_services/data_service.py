from __future__ import annotations


class DataService:
    def __init__(self, provider=None):
        self.provider = provider

    def get_latest(self, symbol: str, interval: str, minutes: int):
        if self.provider is None:
            raise RuntimeError("Live data provider is not configured.")
        return self.provider.fetch_latest(symbol, interval, minutes)

    def get_target(self, symbol: str, interval: str, target_time):
        if self.provider is None:
            raise RuntimeError("Target data provider is not configured.")
        return self.provider.fetch_target_price(symbol, interval, target_time)
