"""
ViscQ.ai ML Service — Feature Engineering
==========================================
Mirrors the feature engineering in train_models.py exactly.
Must be kept in sync with training to avoid train-serve skew.

Input:  raw parameter readings (dict or list of dicts)
Output: feature vector numpy array ready for model.predict()
"""
import numpy as np
from typing import List, Dict, Any, Optional

# ── FEATURE COLUMN ORDER ──────────────────────────────────────
# Must exactly match the order used during training
PARAMS = [
    "viscosity_cst", "temperature_c", "tan",
    "fe_ppm", "cu_ppm", "water_pct", "base_number",
]

FEATURE_COLS = (
    PARAMS +
    [f"{p}_r7"    for p in PARAMS] +
    [f"{p}_r28"   for p in PARAMS] +
    [f"{p}_roc7"  for p in PARAMS] +
    [f"{p}_roc28" for p in PARAMS] +
    ["visc_temp_x", "visc_tan_x", "hours_since_chg",
     "service_life_frac", "engine_hours"]
)


def engineer_features(
    current: Dict[str, Any],
    history: Optional[List[Dict[str, Any]]] = None,
) -> np.ndarray:
    """
    Build a single feature vector from a current reading + its history.

    Parameters
    ----------
    current : dict
        Latest sensor reading with all 8 parameters.
    history : list of dicts, optional
        Recent readings ordered oldest→newest, used for rolling stats.
        If None or empty, rolling features default to current values.

    Returns
    -------
    np.ndarray  shape (1, len(FEATURE_COLS))
    """
    hist = history or []
    feats = {}

    # ── RAW PARAMETERS ───────────────────────────────────────
    for p in PARAMS:
        feats[p] = _safe_float(current.get(p))

    feats["engine_hours"]      = _safe_float(current.get("engine_hours"), 0.0)
    feats["service_life_frac"] = _safe_float(current.get("service_life_frac"), 0.0)

    # ── INTERACTION TERMS ────────────────────────────────────
    feats["visc_temp_x"] = (feats["viscosity_cst"] or 0) * (feats["temperature_c"] or 0)
    feats["visc_tan_x"]  = (feats["viscosity_cst"] or 0) * (feats["tan"] or 0)
    feats["hours_since_chg"] = feats["engine_hours"]

    # ── ROLLING AVERAGES & RATE OF CHANGE ────────────────────
    for p in PARAMS:
        values = [_safe_float(r.get(p)) for r in hist if r.get(p) is not None]
        values = [v for v in values if v is not None]

        # Append current value
        cur_val = feats[p]
        if cur_val is not None:
            values.append(cur_val)

        last7  = values[-7:]  if len(values) >= 7  else values
        last28 = values[-28:] if len(values) >= 28 else values

        fallback = cur_val if cur_val is not None else 0.0

        feats[f"{p}_r7"]    = float(np.mean(last7))  if last7  else fallback
        feats[f"{p}_r28"]   = float(np.mean(last28)) if last28 else fallback
        feats[f"{p}_roc7"]  = float(values[-1] - values[-8])  if len(values) >= 8  else 0.0
        feats[f"{p}_roc28"] = float(values[-1] - values[-29]) if len(values) >= 29 else 0.0

    # ── ASSEMBLE VECTOR ──────────────────────────────────────
    vector = np.array(
        [feats.get(col, 0.0) or 0.0 for col in FEATURE_COLS],
        dtype=np.float64
    ).reshape(1, -1)

    return vector


def engineer_anomaly_features(current: Dict[str, Any]) -> np.ndarray:
    """
    Build the simpler feature vector for the Isolation Forest.
    Uses only raw parameters + interaction terms (no rolling features).
    """
    ANOM_COLS = PARAMS + ["visc_temp_x", "visc_tan_x"]
    feats = {}
    for p in PARAMS:
        feats[p] = _safe_float(current.get(p), 0.0)
    feats["visc_temp_x"] = feats["viscosity_cst"] * feats["temperature_c"]
    feats["visc_tan_x"]  = feats["viscosity_cst"] * feats["tan"]

    return np.array(
        [feats.get(c, 0.0) for c in ANOM_COLS],
        dtype=np.float64
    ).reshape(1, -1)


def _safe_float(value, default: float = 0.0) -> float:
    """Convert a value to float safely, returning default on None/error."""
    if value is None:
        return default
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def get_feature_names() -> List[str]:
    return FEATURE_COLS.copy()
