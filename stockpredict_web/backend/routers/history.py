from __future__ import annotations

import logging
from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query

from stockpredict_web.backend.service_layer import get_services
from stockpredict_web.backend.schemas import (
    HistoryResponse,
    HistoryItem,
    UserFeedbackRequest,
    EvaluatePendingResponse,
)
from stockpredict_web.backend.routers.prediction import _format_record_response

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/history", tags=["History"])


@router.get("/predictions", response_model=HistoryResponse)
def get_prediction_history(
    limit: int = Query(50, ge=1, le=500),
    offset: int = Query(0, ge=0),
    status: Optional[str] = None,
    model_id: Optional[str] = None,
):
    """Retrieve stored predictions from SQLite with optional filtering and feedback."""
    services = get_services()
    db = services.prediction_repository.db

    query = """
        SELECT 
            p.*,
            f.feedback_enabled,
            f.correct AS feedback_correct,
            f.actual_price AS feedback_actual_price,
            f.comment AS feedback_comment
        FROM predictions p
        LEFT JOIN user_feedback f ON p.prediction_id = f.prediction_id
        WHERE 1=1
    """
    params = []
    if status and status.upper() != "ALL":
        query += " AND p.status = ?"
        params.append(status.upper())
    if model_id and model_id != "all":
        query += " AND p.model_id = ?"
        params.append(model_id)

    # Count total
    count_query = f"SELECT COUNT(*) FROM ({query})"
    with db.connect() as conn:
        total = conn.execute(count_query, params).fetchone()[0]

    query += " ORDER BY p.prediction_time DESC LIMIT ? OFFSET ?"
    params.extend([limit, offset])

    items: List[HistoryItem] = []
    with db.connect() as conn:
        for r in conn.execute(query, params).fetchall():
            items.append(HistoryItem(
                prediction_id=str(r["prediction_id"]),
                model_id=str(r["model_id"]),
                symbol=str(r["symbol"]),
                interval=str(r["interval"]),
                input_window_minutes=int(r["input_window_minutes"]),
                prediction_horizon_minutes=int(r["prediction_horizon_minutes"]),
                prediction_time=str(r["prediction_time"]),
                target_time=str(r["target_time"]),
                input_start=str(r["input_start"]),
                input_end=str(r["input_end"]),
                predicted_price=float(r["predicted_price"]),
                predicted_direction=r["predicted_direction"],
                confidence=r["confidence"],
                status=str(r["status"]),
                actual_price=float(r["actual_price"]) if r["actual_price"] is not None else None,
                price_error=float(r["price_error"]) if r["price_error"] is not None else None,
                price_error_pct=float(r["price_error_pct"]) if r["price_error_pct"] is not None else None,
                direction_correct=r["direction_correct"],
                evaluated_at=str(r["evaluated_at"]) if r["evaluated_at"] else None,
                notes_json=str(r["notes_json"]) if r["notes_json"] else None,
                feedback_correct=r["feedback_correct"],
                feedback_actual_price=float(r["feedback_actual_price"]) if r["feedback_actual_price"] is not None else None,
                feedback_comment=str(r["feedback_comment"]) if r["feedback_comment"] else None,
            ))

    return HistoryResponse(total=total, items=items)


@router.delete("/predictions")
def clear_prediction_history():
    """Delete all saved prediction history and related feedback records."""
    services = get_services()
    try:
        deleted_count = services.prediction_repository.clear_history()
        live_service = getattr(services.predictions, "live_prediction_service", None)
        store = getattr(live_service, "store", None)
        records = getattr(store, "records", None)
        if isinstance(records, dict):
            records.clear()
        return {"status": "SUCCESS", "deleted_count": deleted_count}
    except Exception as exc:
        logger.error(f"Clearing prediction history failed: {exc}")
        raise HTTPException(status_code=500, detail="Could not clear prediction history.")


@router.post("/feedback")
def submit_user_feedback(req: UserFeedbackRequest):
    """Save user trading feedback for a prediction record."""
    services = get_services()
    try:
        services.feedback_repository.save(
            prediction_id=req.prediction_id,
            enabled=True,
            correct=req.correct,
            actual_price=req.actual_price,
            comment=req.comment,
        )
        return {"status": "SUCCESS", "prediction_id": req.prediction_id}
    except Exception as exc:
        logger.error(f"Feedback save failed: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))


@router.post("/evaluate", response_model=EvaluatePendingResponse)
def evaluate_history_pending():
    """Trigger evaluation of all pending predictions in history."""
    services = get_services()
    try:
        evaluated = services.predictions.evaluate_pending()
        for rec in evaluated:
            services.prediction_repository.update_evaluation(rec)
        formatted = [_format_record_response(r) for r in evaluated]
        return EvaluatePendingResponse(
            evaluated_count=len(formatted),
            evaluated_predictions=formatted,
        )
    except Exception as exc:
        logger.error(f"History evaluation failed: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))
