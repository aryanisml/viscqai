"""
ViscQ.ai ML Service — Prediction Service
=========================================
Orchestrates classification, regression, and anomaly detection.
Generates SHAP-proxy feature importance for dashboard bars.
Falls back to rule-based heuristics if models are not loaded.
"""
import numpy as np
import logging
from typing import Dict, Any, List, Optional

from src.models.registry import (
    get_classifier, get_regressor, get_anomaly, get_scaler,
    get_feature_importance, get_versions, is_operational,
)
from src.services.features import (
    engineer_features, engineer_anomaly_features, PARAMS,
)

logger = logging.getLogger("viscqai.predict")

# ── THRESHOLDS (confirmed by SME) ─────────────────────────────
THRESHOLDS = {
    "viscosity_cst": {"watch": 80.0,  "replace": 90.0},
    "temperature_c": {"watch": 85.0,  "replace": 95.0},
    "tan":           {"watch": 1.8,   "replace": 3.0},
    "fe_ppm":        {"watch": 30.0,  "replace": 50.0},
    "cu_ppm":        {"watch": 15.0,  "replace": 20.0},
    "water_pct":     {"watch": 0.30,  "replace": 0.50},
    "base_number":   {"watch": 25.0,  "replace": 15.0},  # lower = worse
}

PARAM_LABELS = {
    "viscosity_cst": "Viscosity",
    "temperature_c": "Temperature",
    "tan":           "Total acid number",
    "fe_ppm":        "Fe particles",
    "cu_ppm":        "Cu particles",
    "water_pct":     "Water content",
    "base_number":   "Base Number",
    "engine_hours":  "Engine hours",
}


def run_full_prediction(
    vessel_id: str,
    features: Dict[str, Any],
    history: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """
    Run all three models on a reading and return a complete prediction.

    Returns
    -------
    dict with keys:
        replacement_needed, confidence, days_to_replacement,
        health_score, anomaly_score, alert_suppressed,
        shap_values, health_status, model_version, source
    """
    if not is_operational():
        logger.warning("Models not loaded — using fallback heuristic")
        return _fallback_prediction(features)

    try:
        return _ml_prediction(vessel_id, features, history or [])
    except Exception as e:
        logger.error(f"ML prediction failed for {vessel_id}: {e}", exc_info=True)
        return _fallback_prediction(features)


# ── ML-BASED PREDICTION ────────────────────────────────────────
def _ml_prediction(
    vessel_id: str,
    features: Dict[str, Any],
    history: List[Dict[str, Any]],
) -> Dict[str, Any]:

    versions = get_versions()

    # 1. Build feature vector
    X_full  = engineer_features(features, history)
    X_anom  = engineer_anomaly_features(features)

    # 2. Anomaly detection (false alarm check) ─────────────────
    anomaly_score    = 0.12
    alert_suppressed = False
    iso  = get_anomaly()
    scl  = get_scaler()

    if iso is not None:
        try:
            X_anom_s = scl.transform(X_anom) if scl is not None else X_anom
            # IsolationForest: -1 = anomaly, +1 = normal
            # decision_function: negative = more anomalous
            raw_score = iso.decision_function(X_anom_s)[0]
            # Normalise to 0-1 range (higher = more anomalous)
            anomaly_score = float(np.clip(1.0 - (raw_score + 0.5), 0.0, 1.0))
            iso_pred      = iso.predict(X_anom_s)[0]  # -1 or +1

            # Suppress if anomaly detector flags it AND degradation params
            # show it's isolated (not a genuine multi-param degradation)
            if iso_pred == -1 and anomaly_score > 0.65:
                alert_suppressed = _is_isolated_spike(features)
        except Exception as e:
            logger.warning(f"Anomaly detection error: {e}")

    # 3. Classifier (replacement within 14 days) ───────────────
    clf = get_classifier()
    replacement_needed = False
    confidence         = 0.5
    try:
        proba              = clf.predict_proba(X_full)[0]
        confidence         = float(proba[1])    # P(replace)
        replacement_needed = bool(confidence >= 0.5)

        # If anomaly detector suppressed it, override replacement flag
        if alert_suppressed:
            replacement_needed = False
            confidence         = max(0.0, confidence - 0.4)
    except Exception as e:
        logger.warning(f"Classifier error: {e}")
        replacement_needed, confidence = _threshold_classify(features)

    # 4. Regressor (days to replacement) ──────────────────────
    reg = get_regressor()
    days_to_replacement = None
    try:
        raw_days            = float(reg.predict(X_full)[0])
        days_to_replacement = float(max(0.0, raw_days))
    except Exception as e:
        logger.warning(f"Regressor error: {e}")
        days_to_replacement = _estimate_days(features)

    # 5. Health score (0-100) ──────────────────────────────────
    health_score = _compute_health_score(features, confidence)

    # 6. Health status label ───────────────────────────────────
    health_status = (
        "replace" if replacement_needed else
        "watch"   if _any_watch_breach(features) else
        "healthy"
    )

    # 7. SHAP-proxy (feature importance × feature value deviation) ─
    shap_values = _compute_shap_proxy(features)

    return {
        "replacement_needed":   replacement_needed,
        "confidence":           round(confidence, 4),
        "days_to_replacement":  round(days_to_replacement, 1) if days_to_replacement else None,
        "health_score":         health_score,
        "anomaly_score":        round(anomaly_score, 4),
        "alert_suppressed":     alert_suppressed,
        "shap_values":          shap_values,
        "health_status":        health_status,
        "model_version":        versions.get("classifier", "v1"),
        "source":               "ml_service",
    }


# ── HELPER FUNCTIONS ──────────────────────────────────────────

def _is_isolated_spike(features: Dict) -> bool:
    """
    True if only viscosity is anomalous while other correlated params are stable.
    This is the signature of a sensor fault / false alarm.
    """
    v   = features.get("viscosity_cst") or 0
    tan = features.get("tan")           or 0
    fe  = features.get("fe_ppm")        or 0
    cu  = features.get("cu_ppm")        or 0

    visc_spiked = v >= THRESHOLDS["viscosity_cst"]["watch"]
    tan_stable  = tan < THRESHOLDS["tan"]["watch"]
    fe_stable   = fe  < THRESHOLDS["fe_ppm"]["watch"]
    cu_stable   = cu  < THRESHOLDS["cu_ppm"]["watch"]

    return visc_spiked and tan_stable and fe_stable and cu_stable


def _threshold_classify(features: Dict):
    """Rule-based classification fallback."""
    score = sum([
        features.get("viscosity_cst", 0) >= THRESHOLDS["viscosity_cst"]["replace"],
        features.get("tan",           0) >= THRESHOLDS["tan"]["replace"],
        features.get("fe_ppm",        0) >= THRESHOLDS["fe_ppm"]["replace"],
        features.get("cu_ppm",        0) >= THRESHOLDS["cu_ppm"]["replace"],
        features.get("water_pct",     0) >= THRESHOLDS["water_pct"]["replace"],
        (features.get("base_number") or 99) <= THRESHOLDS["base_number"]["replace"],
    ])
    confidence = min(0.95, score / 3)
    return score >= 1, confidence


def _estimate_days(features: Dict) -> float:
    v   = features.get("viscosity_cst") or 0
    tan = features.get("tan")           or 0
    sf  = features.get("service_life_frac") or 0
    margin_v   = max(0, THRESHOLDS["viscosity_cst"]["replace"] - v)
    margin_tan = max(0, THRESHOLDS["tan"]["replace"] - tan)
    days_raw   = min(margin_v * 2.5, margin_tan * 8, (1 - sf) * 60)
    return float(max(0, days_raw))


def _any_watch_breach(features: Dict) -> bool:
    checks = [
        (features.get("viscosity_cst") or 0) >= THRESHOLDS["viscosity_cst"]["watch"],
        (features.get("tan")           or 0) >= THRESHOLDS["tan"]["watch"],
        (features.get("fe_ppm")        or 0) >= THRESHOLDS["fe_ppm"]["watch"],
        (features.get("cu_ppm")        or 0) >= THRESHOLDS["cu_ppm"]["watch"],
        (features.get("water_pct")     or 0) >= THRESHOLDS["water_pct"]["watch"],
        (features.get("base_number") or 99)  <= THRESHOLDS["base_number"]["watch"],
    ]
    return any(checks)


def _compute_health_score(features: Dict, confidence: float) -> int:
    """0 (critical) → 100 (perfect). Inverse of replacement confidence."""
    base = int((1.0 - confidence) * 100)
    # Penalise for any watch breaches
    watch_count = sum([
        (features.get("viscosity_cst") or 0) >= THRESHOLDS["viscosity_cst"]["watch"],
        (features.get("tan")           or 0) >= THRESHOLDS["tan"]["watch"],
        (features.get("fe_ppm")        or 0) >= THRESHOLDS["fe_ppm"]["watch"],
    ])
    return max(5, min(100, base - watch_count * 8))


def _compute_shap_proxy(features: Dict) -> List[Dict]:
    """
    Approximate SHAP values using feature importance × deviation from healthy baseline.
    Used when true SHAP library is not available.
    """
    fi = get_feature_importance("classifier")
    if not fi:
        # Default importance ordering from training
        fi = {
            "viscosity_cst": 0.840, "tan": 0.036, "visc_temp_x": 0.021,
            "fe_ppm": 0.011, "visc_tan_x": 0.011, "temperature_c": 0.009,
            "engine_hours": 0.008, "cu_ppm": 0.006,
        }

    # Normalised deviation from healthy midpoint
    healthy_midpoints = {
        "viscosity_cst": 70.0, "temperature_c": 75.0, "tan": 1.0,
        "fe_ppm": 15.0, "cu_ppm": 7.0, "water_pct": 0.1, "base_number": 35.0,
    }
    replace_range = {
        "viscosity_cst": 30.0, "temperature_c": 20.0, "tan": 2.0,
        "fe_ppm": 35.0, "cu_ppm": 13.0, "water_pct": 0.4, "base_number": 25.0,
    }

    shap_raw = {}
    for p in PARAMS:
        val   = features.get(p)
        if val is None:
            continue
        mid   = healthy_midpoints.get(p, 0)
        rng   = replace_range.get(p, 1)
        imp   = fi.get(p, fi.get(f"{p}_r7", 0.01))

        if p == "base_number":
            deviation = max(0.0, (mid - float(val)) / rng)
        else:
            deviation = max(0.0, (float(val) - mid) / rng)

        shap_raw[p] = float(imp) * min(1.0, deviation)

    # Normalise to 0–1 range
    total = sum(shap_raw.values()) or 1.0
    shap_norm = {p: v / total for p, v in shap_raw.items()}

    # Sort by importance descending, return top 5
    sorted_shap = sorted(shap_norm.items(), key=lambda x: x[1], reverse=True)[:5]

    return [
        {
            "feature": p,
            "label":   PARAM_LABELS.get(p, p),
            "value":   round(v, 4),
        }
        for p, v in sorted_shap
    ]


# ── FALLBACK HEURISTIC ────────────────────────────────────────
def _fallback_prediction(features: Dict) -> Dict[str, Any]:
    """
    Rule-based prediction used when models are not loaded.
    Produces reasonable outputs for demo purposes.
    """
    replacement_needed, confidence = _threshold_classify(features)
    days = _estimate_days(features)
    health_score = _compute_health_score(features, confidence)
    health_status = (
        "replace" if replacement_needed else
        "watch"   if _any_watch_breach(features) else
        "healthy"
    )

    return {
        "replacement_needed":  replacement_needed,
        "confidence":          round(confidence, 4),
        "days_to_replacement": round(days, 1),
        "health_score":        health_score,
        "anomaly_score":       0.12,
        "alert_suppressed":    False,
        "shap_values":         _compute_shap_proxy(features),
        "health_status":       health_status,
        "model_version":       "fallback",
        "source":              "fallback_heuristic",
    }
