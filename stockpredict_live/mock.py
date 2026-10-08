class MockLiveProvider:
    def __init__(self, frame, target_prices):
        self.frame = frame.copy()
        self.target_prices = target_prices

    def fetch_latest(self, symbol, interval, minutes):
        return self.frame.tail(minutes).copy()

    def fetch_target_price(self, symbol, interval, target_time):
        return self.target_prices.get(target_time)


class MockPredictor:
    def __init__(self, predicted_price):
        self.predicted_price = predicted_price

    def __call__(self, frame, request):
        current = float(frame["Close"].iloc[-1])
        direction = 1 if self.predicted_price > current else 0
        return {
            "predicted_price": self.predicted_price,
            "predicted_direction": direction,
            "confidence": 0.80,
        }
