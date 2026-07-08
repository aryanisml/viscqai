"""
ViscQ.ai ML Service — Prediction Router
========================================
POST /predict/full     — classifier + regressor + anomaly detector
POST /predict/classify — classifier only
POST /predict/rul      — regressor (remaining useful life) only
POST /predict/anomaly  — anomaly detector only
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any

from src.services.predictor import run_full_prediction
from src.models.registry import is_operational, get_versions

router = APIRouter(prefix="/predict", tags=["Prediction"])


# ── REQUEST / RESPONSE SCHEMAS ────────────────────────────────

class SensorFeatures(BaseModel):
    """Raw sensor reading + engineered features from the Node.js API."""
    vessel_id:         str
    viscosity_cst:     Optional[float] = None
    temperature_c:     Optional[float] = None
    tan:               Optional[float] = None
    fe_ppm:            Optional[float] = None
    cu_ppm:            Optional[float] = None
    water_pct:         Optional[float] = None
    base_number:       Optional[float] = None
    engine_hours:      float = 0.0
    service_life_frac: float = 0.0
    # Pre-computed rolling/interaction features (optional — computed here if absent)
    viscosity_cst_r7:   Optional[float] = None
    viscosity_cst_r28:  Optional[float] = None
    viscosity_cst_roc7: Optional[float] = None
    tan_r7:             Optional[float] = None
    tan_r28:            Optional[float] = None
    visc_temp_x:        Optional[float] = None
    visc_tan_x:         Optional[float] = None
    hours_since_chg:    Optional[float] = None

    model_config = {"extra": "allow"}   # accept any additional engineered features


class ReadingWithHistory(BaseModel):
    vessel_id: str
    features:  Dict[str, Any]
    history:   Optional[List[Dict[str, Any]]] = Field(default_factory=list)


class ShapValue(BaseModel):
    feature: str
    label:   str
    value:   float


class PredictionResponse(BaseModel):
    replacement_needed:   bool
    confidence:           float
    days_to_replacement:  Optional[float]
    health_score:         int
    anomaly_score:        float
    alert_suppressed:     bool
    shap_values:          List[ShapValue]
    health_status:        str
    model_version:        str
    source:               str


# ── ENDPOINTS ─────────────────────────────────────────────────

@router.post("/full", response_model=PredictionResponse, summary="Full prediction pipeline")
async def predict_full(payload: ReadingWithHistory):
    """
    Run all three models (classifier + regressor + anomaly).
    This is the primary endpoint called by the Node.js API
    after every sensor reading is ingested.
    """
    try:
        result = run_full_prediction(
            vessel_id=payload.vessel_id,
            features=payload.features,
            history=payload.history,
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/classify", summary="Replacement classifier only")
async def predict_classify(payload: ReadingWithHistory):
    """Binary classification: will oil need replacing within 14 days?"""
    result = run_full_prediction(payload.vessel_id, payload.features, payload.history)
    return {
        "replacement_needed": result["replacement_needed"],
        "confidence":         result["confidence"],
        "health_status":      result["health_status"],
        "model_version":      result["model_version"],
        "source":             result["source"],
    }


@router.post("/rul", summary="Remaining useful life regressor only")
async def predict_rul(payload: ReadingWithHistory):
    """Predict days remaining before oil replacement needed."""
    result = run_full_prediction(payload.vessel_id, payload.features, payload.history)
    return {
        "days_to_replacement": result["days_to_replacement"],
        "health_score":        result["health_score"],
        "model_version":       result["model_version"],
        "source":              result["source"],
    }


@router.post("/anomaly", summary="Anomaly / false alarm detector only")
async def predict_anomaly(payload: ReadingWithHistory):
    """
    Check if a reading is a false alarm (isolated single-parameter spike).
    Returns anomaly_score (0=normal, 1=highly anomalous) and
    alert_suppressed flag.
    """
    result = run_full_prediction(payload.vessel_id, payload.features, payload.history)
    return {
        "anomaly_score":   result["anomaly_score"],
        "alert_suppressed": result["alert_suppressed"],
        "model_version":   result["model_version"],
        "source":          result["source"],
    }


@router.get("/status", summary="Prediction service status")
async def prediction_status():
    return {
        "operational": is_operational(),
        "model_versions": get_versions(),
        "mode": "ml_service" if is_operational() else "fallback_heuristic",
    }
