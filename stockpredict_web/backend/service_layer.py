from __future__ import annotations

import os
from pathlib import Path
from typing import Optional

from stockpredict_app import build_application
from stockpredict_services.app import ApplicationServices

# Project root directory
PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
DEFAULT_DB_PATH = PROJECT_ROOT / "data" / "stockpredict.db"
DEFAULT_MODELS_DIR = PROJECT_ROOT / "data" / "models"

_services_instance: Optional[ApplicationServices] = None


def get_services(db_path: Optional[str | Path] = None) -> ApplicationServices:
    """Return the singleton instance of ApplicationServices, initialized on first call."""
    global _services_instance
    if _services_instance is None:
        path = Path(db_path) if db_path else DEFAULT_DB_PATH
        if not path.is_absolute():
            path = PROJECT_ROOT / path
        
        # Ensure parent directory exists
        path.parent.mkdir(parents=True, exist_ok=True)
        DEFAULT_MODELS_DIR.mkdir(parents=True, exist_ok=True)
        
        _services_instance = build_application(db_path=str(path))
        # Ensure model training points to the absolute models dir
        if hasattr(_services_instance, "model_training"):
            _services_instance.model_training.artifact_dir = DEFAULT_MODELS_DIR
            
    return _services_instance


def reset_services() -> None:
    """Reset the singleton instance (useful in tests)."""
    global _services_instance
    _services_instance = None
