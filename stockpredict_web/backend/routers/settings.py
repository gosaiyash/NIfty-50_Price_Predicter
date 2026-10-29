from __future__ import annotations

import logging
from pathlib import Path
from fastapi import APIRouter, HTTPException

from stockpredict_web.backend.service_layer import get_services, DEFAULT_DB_PATH, DEFAULT_MODELS_DIR
from stockpredict_web.backend.schemas import SettingsGetResponse, SettingsUpdateRequest

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/settings", tags=["Settings"])


@router.get("", response_model=SettingsGetResponse)
def get_application_settings():
    """Retrieve application settings and backend storage metadata."""
    services = get_services()
    db = services.prediction_repository.db

    feedback_enabled = (services.settings.get("trading_feedback_enabled") or "false").lower() == "true"
    advanced_mode = (services.settings.get("advanced_mode") or "false").lower() == "true"
    show_model_registry = (services.settings.get("show_model_registry") or "false").lower() == "true"
    show_latest_prediction_details = (services.settings.get("show_latest_prediction_details") or "false").lower() == "true"
    default_symbol = services.settings.get("default_symbol") or "NIFTY50"
    default_interval = services.settings.get("default_interval") or "1m"
    default_window = int(services.settings.get("default_input_window_minutes") or 30)
    default_horizon = int(services.settings.get("default_prediction_horizon_minutes") or 5)

    # Database stats
    db_path = Path(db.path)
    db_size = db_path.stat().st_size if db_path.exists() else 0

    with db.connect() as conn:
        total_models = conn.execute("SELECT COUNT(*) FROM models").fetchone()[0]
        total_preds = conn.execute("SELECT COUNT(*) FROM predictions").fetchone()[0]

    return SettingsGetResponse(
        trading_feedback_enabled=feedback_enabled,
        advanced_mode=advanced_mode,
        show_model_registry=show_model_registry,
        show_latest_prediction_details=show_latest_prediction_details,
        default_symbol=default_symbol,
        default_interval=default_interval,
        default_input_window_minutes=default_window,
        default_prediction_horizon_minutes=default_horizon,
        database_path=str(db_path.resolve()),
        database_size_bytes=db_size,
        models_directory=str(DEFAULT_MODELS_DIR.resolve()),
        total_models=total_models,
        total_predictions=total_preds,
    )


@router.post("", response_model=SettingsGetResponse)
def update_application_settings(req: SettingsUpdateRequest):
    """Update application settings stored in SQLite."""
    services = get_services()

    if req.trading_feedback_enabled is not None:
        services.settings.set("trading_feedback_enabled", "true" if req.trading_feedback_enabled else "false")
    if req.advanced_mode is not None:
        services.settings.set("advanced_mode", "true" if req.advanced_mode else "false")
    if req.show_model_registry is not None:
        services.settings.set("show_model_registry", "true" if req.show_model_registry else "false")
    if req.show_latest_prediction_details is not None:
        services.settings.set("show_latest_prediction_details", "true" if req.show_latest_prediction_details else "false")
    if req.default_symbol is not None:
        services.settings.set("default_symbol", req.default_symbol)
    if req.default_interval is not None:
        services.settings.set("default_interval", req.default_interval)
    if req.default_input_window_minutes is not None:
        services.settings.set("default_input_window_minutes", str(req.default_input_window_minutes))
    if req.default_prediction_horizon_minutes is not None:
        services.settings.set("default_prediction_horizon_minutes", str(req.default_prediction_horizon_minutes))

    return get_application_settings()
