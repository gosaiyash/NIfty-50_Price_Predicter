from .contracts import ModelCapability, LivePredictionRequest, Phase8ValidationError


MODEL_CAPABILITIES = {
    "xgboost_regressor_v1": ModelCapability(
        model_id="xgboost_regressor_v1",
        model_name="XGBoost Regressor",
        active=True,
        supported_intervals=("1m",),
        supported_input_windows=(30,),
        supported_horizons=(5,),
    ),
    "cnn_v1": ModelCapability(
        model_id="cnn_v1",
        model_name="CNN",
        active=False,
        supported_intervals=("1m",),
        supported_input_windows=(30,),
        supported_horizons=(5,),
    ),
}


def validate_request(request: LivePredictionRequest) -> None:
    cap = MODEL_CAPABILITIES.get(request.model_id)
    if cap is None:
        raise Phase8ValidationError(f"Unknown model: {request.model_id}")
    if not cap.active:
        raise Phase8ValidationError(f"Model is not active: {request.model_id}")
    if request.interval not in cap.supported_intervals:
        raise Phase8ValidationError(
            f"{request.model_id} does not support interval {request.interval}"
        )
    if request.input_window_minutes not in cap.supported_input_windows:
        raise Phase8ValidationError(
            f"{request.model_id} does not support {request.input_window_minutes}-minute input"
        )
    if request.prediction_horizon_minutes not in cap.supported_horizons:
        raise Phase8ValidationError(
            f"{request.model_id} does not support {request.prediction_horizon_minutes}-minute horizon"
        )
