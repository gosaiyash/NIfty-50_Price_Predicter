from datetime import datetime, timedelta
import pandas as pd

from stockpredict_live.contracts import LivePredictionRequest, Phase8ValidationError
from stockpredict_live.mock import MockLiveProvider, MockPredictor
from stockpredict_live.registry import validate_request
from stockpredict_live.service import LivePredictionService


def build_frame(start, n=30):
    rows = []
    for i in range(n):
        rows.append({
            "datetime": start + timedelta(minutes=i),
            "Open": 100 + i,
            "High": 101 + i,
            "Low": 99 + i,
            "Close": 100 + i,
            "Volume": 1000 + i,
        })
    return pd.DataFrame(rows)


def main():
    now = datetime(2026, 1, 1, 10, 0)
    frame = build_frame(now, 30)
    target_time = now + timedelta(minutes=5)

    provider = MockLiveProvider(frame, {target_time: 140.0})
    predictor = MockPredictor(135.0)

    request = LivePredictionRequest(
        symbol="NIFTY50",
        interval="1m",
        input_window_minutes=30,
        prediction_horizon_minutes=5,
        model_id="xgboost_regressor_v1",
    )

    validate_request(request)

    try:
        validate_request(
            LivePredictionRequest(
                symbol="NIFTY50",
                interval="5m",
                input_window_minutes=30,
                prediction_horizon_minutes=5,
                model_id="xgboost_regressor_v1",
            )
        )
    except Phase8ValidationError:
        pass
    else:
        raise AssertionError("Unsupported interval should fail validation.")

    service = LivePredictionService(
        live_provider=provider,
        target_provider=provider,
        predictor=predictor,
        data_delay_buffer_seconds=0,
        user_feedback_enabled=False,
    )

    record = service.create_prediction(request, now=now)
    assert record.status == "PENDING"
    assert record.target_time == target_time

    evaluated = service.evaluate_pending(now=target_time)
    assert len(evaluated) == 1
    assert record.status == "EVALUATED"
    assert record.actual_price == 140.0
    assert record.price_error == 5.0
    assert record.direction_correct is True

    try:
        service.add_user_feedback(record.prediction_id, correct=True)
    except RuntimeError:
        pass
    else:
        raise AssertionError("Feedback should be disabled by default.")

    print("All Phase 8 offline tests passed.")


if __name__ == "__main__":
    main()
