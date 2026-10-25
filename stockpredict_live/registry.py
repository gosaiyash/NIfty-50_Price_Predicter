from .contracts import ModelCapability, LivePredictionRequest, Phase8ValidationError

_COMMON_INTERVALS = ("1m", "5m", "15m", "30m", "60m")
_COMMON_WINDOWS = tuple(range(1, 241))
_COMMON_HORIZONS = tuple(range(1, 121))

MODEL_CAPABILITIES = {
    "all_models_ensemble": ModelCapability(
        model_id="all_models_ensemble",
        model_name="All Models (Combined / Ensemble)",
        active=True,
        supported_intervals=_COMMON_INTERVALS,
        supported_input_windows=_COMMON_WINDOWS,
        supported_horizons=_COMMON_HORIZONS,
    ),
    "xgboost_regressor_v1": ModelCapability(
        model_id="xgboost_regressor_v1",
        model_name="XGBoost Regressor",
        active=True,
        supported_intervals=_COMMON_INTERVALS,
        supported_input_windows=_COMMON_WINDOWS,
        supported_horizons=_COMMON_HORIZONS,
    ),
    "random_forest_regressor_v1": ModelCapability(
        model_id="random_forest_regressor_v1",
        model_name="Random Forest Regressor",
        active=True,
        supported_intervals=_COMMON_INTERVALS,
        supported_input_windows=_COMMON_WINDOWS,
        supported_horizons=_COMMON_HORIZONS,
    ),
    "polynomial_regressor_v1": ModelCapability(
        model_id="polynomial_regressor_v1",
        model_name="Polynomial Regression",
        active=True,
        supported_intervals=_COMMON_INTERVALS,
        supported_input_windows=_COMMON_WINDOWS,
        supported_horizons=_COMMON_HORIZONS,
    ),
    "xgboost_classifier_v1": ModelCapability(
        model_id="xgboost_classifier_v1",
        model_name="XGBoost Classifier",
        active=True,
        supported_intervals=_COMMON_INTERVALS,
        supported_input_windows=_COMMON_WINDOWS,
        supported_horizons=_COMMON_HORIZONS,
    ),
    "random_forest_classifier_v1": ModelCapability(
        model_id="random_forest_classifier_v1",
        model_name="Random Forest Classifier",
        active=True,
        supported_intervals=_COMMON_INTERVALS,
        supported_input_windows=_COMMON_WINDOWS,
        supported_horizons=_COMMON_HORIZONS,
    ),
    "logistic_regression_v1": ModelCapability(
        model_id="logistic_regression_v1",
        model_name="Logistic Regression",
        active=True,
        supported_intervals=_COMMON_INTERVALS,
        supported_input_windows=_COMMON_WINDOWS,
        supported_horizons=_COMMON_HORIZONS,
    ),
    "cnn_v1": ModelCapability(
        model_id="cnn_v1",
        model_name="CNN",
        active=False,
        supported_intervals=_COMMON_INTERVALS,
        supported_input_windows=_COMMON_WINDOWS,
        supported_horizons=_COMMON_HORIZONS,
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
