from __future__ import annotations

import json
import logging
from datetime import datetime
from pathlib import Path
from typing import List
from fastapi import APIRouter, HTTPException

from stockpredict_services.model_training_service import ModelTrainingService
from stockpredict_web.backend.service_layer import get_services
from stockpredict_web.backend.schemas import (
    ModelItem,
    BatchTrainRequest,
    BatchTrainResponse,
    ModelTrainSingleResult,
    TrainedModelRow,
    DatasetYearsResponse,
    AdvanceTrainRequest,
    AdvanceTrainResponse,
    RestoreCheckpointRequest,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/model-lab", tags=["Model Lab"])


@router.get("/available", response_model=List[ModelItem])
def get_available_models():
    """List all six available models (3 regression, 3 classification) supported by the training pipeline."""
    return [
        ModelItem(
            model_id=m["model_id"],
            model_name=m["model_name"],
            task_type=m["task_type"],
        )
        for m in ModelTrainingService.available_models()
    ]


@router.get("/trained", response_model=List[TrainedModelRow])
def get_trained_models():
    """List all trained model artifacts registered in the SQLite repository."""
    services = get_services()
    trained = services.models.list_trained_models()
    rows: List[TrainedModelRow] = []

    for r in trained:
        meta = {}
        try:
            meta = json.loads(r.get("metadata_json") or "{}")
        except Exception:
            pass

        model_id = str(r.get("model_id", ""))
        task_type = meta.get("task_type") or ("classification" if "classifier" in model_id.lower() or "logistic" in model_id.lower() else "regression")

        rows.append(TrainedModelRow(
            model_id=model_id,
            model_name=str(r.get("model_name", model_id)),
            version=str(r.get("version", "v1")),
            status=str(r.get("status", "ACTIVE")),
            symbol=r.get("symbol"),
            interval=r.get("interval"),
            input_window_minutes=r.get("input_window_minutes"),
            prediction_horizon_minutes=r.get("prediction_horizon_minutes"),
            feature_count=r.get("feature_count"),
            artifact_path=r.get("artifact_path"),
            created_at=str(r.get("created_at", "")),
            task_type=task_type,
            samples_train=meta.get("samples_train"),
            samples_validation=meta.get("samples_validation"),
            mae=meta.get("mae"),
            rmse=meta.get("rmse"),
            r2=meta.get("r2"),
            accuracy=meta.get("accuracy"),
            precision=meta.get("precision"),
            recall=meta.get("recall"),
            f1=meta.get("f1"),
            direction_accuracy=meta.get("direction_accuracy"),
            metadata=meta,
        ))

    return rows


@router.post("/inspect-dataset")
def inspect_dataset(req: dict):
    """Inspect CSV for date range, features, and target column readiness."""
    csv_path = req.get("csv_path", "").strip()
    if not csv_path:
        raise HTTPException(status_code=400, detail="CSV path is required.")
    
    services = get_services()
    try:
        info = services.model_training.inspect_csv(csv_path)
        return {
            "path": info["path"],
            "first_datetime": str(info.get("first_datetime", "")),
            "last_datetime": str(info.get("last_datetime", "")),
            "feature_count": info.get("feature_count", 0),
            "target_ready_for_regression": info.get("target_ready_for_regression", False),
            "target_ready_for_classification": info.get("target_ready_for_classification", False),
        }
    except Exception as exc:
        logger.error(f"Dataset inspection failed: {exc}")
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/train-batch", response_model=BatchTrainResponse)
def train_selected_models(req: BatchTrainRequest):
    """Train selected models sequentially in batch mode using shared dataset and hyperparameters."""
    services = get_services()
    if not req.model_ids:
        raise HTTPException(status_code=400, detail="Select at least one model to train.")
    
    csv_path = req.csv_path.strip()
    if not csv_path or not Path(csv_path).exists():
        raise HTTPException(status_code=400, detail=f"Dataset CSV not found: {csv_path}")

    # Parse dates and times
    try:
        date_from_obj = datetime.strptime(req.date_from, "%Y-%m-%d").date()
        date_to_obj = datetime.strptime(req.date_to, "%Y-%m-%d").date()
        time_from_obj = datetime.strptime(req.time_from, "%H:%M").time()
        time_to_obj = datetime.strptime(req.time_to, "%H:%M").time()
    except Exception as parse_exc:
        raise HTTPException(status_code=400, detail=f"Invalid date or time format: {parse_exc}")

    available_map = {m["model_id"]: m for m in ModelTrainingService.available_models()}
    results: List[ModelTrainSingleResult] = []
    successful_count = 0
    failed_count = 0

    for model_id in req.model_ids:
        if model_id not in available_map:
            results.append(ModelTrainSingleResult(
                model_id=model_id,
                model_name=model_id,
                task_type="unknown",
                success=False,
                error=f"Model ID '{model_id}' is not in available models.",
            ))
            failed_count += 1
            continue

        item = available_map[model_id]
        model_name = item["model_name"]
        task_type = item["task_type"]

        try:
            res = services.model_training.train(
                csv_path=csv_path,
                model_id=model_id,
                model_name=model_name,
                date_from=date_from_obj,
                date_to=date_to_obj,
                time_from=time_from_obj,
                time_to=time_to_obj,
                validation_percent=req.validation_percent,
                sample_limit=req.sample_limit,
                interval=req.interval,
                horizon_minutes=req.horizon_minutes,
                max_depth=req.max_depth,
                n_estimators=req.n_estimators,
            )

            results.append(ModelTrainSingleResult(
                model_id=model_id,
                model_name=model_name,
                task_type=task_type,
                success=True,
                artifact_path=res.artifact_path,
                metadata_path=res.metadata_path,
                samples_total=res.samples_total,
                samples_train=res.samples_train,
                samples_validation=res.samples_validation,
                feature_count=res.feature_count,
                mae=res.mae,
                rmse=res.rmse,
                r2=res.r2,
                direction_accuracy=res.direction_accuracy,
                baseline_mae=res.baseline_mae,
                baseline_rmse=res.baseline_rmse,
                accuracy=res.accuracy,
                precision=res.precision,
                recall=res.recall,
                f1=res.f1,
                majority_accuracy=res.majority_accuracy,
                trained_at=res.trained_at,
            ))
            successful_count += 1
        except Exception as train_exc:
            logger.error(f"Training failed for {model_id}: {train_exc}")
            results.append(ModelTrainSingleResult(
                model_id=model_id,
                model_name=model_name,
                task_type=task_type,
                success=False,
                error=str(train_exc),
            ))
            failed_count += 1

    return BatchTrainResponse(
        total_selected=len(req.model_ids),
        successful_count=successful_count,
        failed_count=failed_count,
        results=results,
        trained_at=datetime.now().astimezone().isoformat(),
    )


@router.get("/dataset-years", response_model=DatasetYearsResponse)
def get_dataset_years(csv_path: str):
    """Scan CSV for distinct years and row counts with memory-efficient single-column reading and caching."""
    clean_path = csv_path.strip()
    if not clean_path:
        raise HTTPException(status_code=400, detail="csv_path parameter is required.")
    
    services = get_services()
    try:
        data = services.model_training.get_dataset_years(clean_path)
        return DatasetYearsResponse(**data)
    except Exception as exc:
        logger.error(f"Failed to scan dataset years: {exc}")
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/train-advance", response_model=AdvanceTrainResponse)
def train_advance(req: AdvanceTrainRequest):
    """
    Advance Batch & Save Point Training:
    - Trains full dataset sequentially year-by-year in chunks.
    - User customizes Tree Max Depth, Validation %, and Estimators.
    - Automatically skips sample limits (trains on 100% of rows for each selected year).
    - Automatically saves an immutable save-point checkpoint (.joblib + .json) per year.
    - Updates active primary model weights and records run in SQLite.
    """
    if not req.model_ids:
        raise HTTPException(status_code=400, detail="Select at least one model to train.")
    if not req.years:
        raise HTTPException(status_code=400, detail="Select at least one year to train.")
    
    clean_path = req.csv_path.strip()
    if not clean_path or not Path(clean_path).exists():
        raise HTTPException(status_code=400, detail=f"Dataset CSV not found: {clean_path}")

    services = get_services()
    try:
        result = services.model_training.train_advance_batch(
            csv_path=clean_path,
            model_ids=req.model_ids,
            years=req.years,
            validation_percent=req.validation_percent,
            max_depth=req.max_depth,
            n_estimators=req.n_estimators,
            save_checkpoints=req.save_checkpoints,
        )
        return AdvanceTrainResponse(**result)
    except Exception as exc:
        logger.error(f"Advance training failed: {exc}")
        raise HTTPException(status_code=400, detail=str(exc))


@router.get("/checkpoints")
def list_checkpoints():
    """List all saved model checkpoints in data/models/checkpoints/."""
    services = get_services()
    try:
        return services.model_training.list_checkpoints()
    except Exception as exc:
        logger.error(f"Failed to list checkpoints: {exc}")
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/restore-checkpoint")
def restore_checkpoint(req: RestoreCheckpointRequest):
    """Restore a saved checkpoint save-point as the active primary model weights."""
    checkpoint_id = req.checkpoint_id.strip()
    if not checkpoint_id:
        raise HTTPException(status_code=400, detail="checkpoint_id is required.")
    
    services = get_services()
    try:
        return services.model_training.restore_checkpoint(checkpoint_id)
    except Exception as exc:
        logger.error(f"Failed to restore checkpoint {checkpoint_id}: {exc}")
        raise HTTPException(status_code=400, detail=str(exc))
