"""
ViscQ.ai ML Service — Model Registry
======================================
Loads model artefacts (.pkl) and metadata (model_card.json,
feature_importance_*.json) from MODELS_DIR at startup, and exposes
them to the rest of the service through simple getter functions.

This module is the single source of truth for "what models are
currently loaded" — predictor.py, retrainer.py, and the routers all
go through it rather than touching files directly.

If artefacts are missing or fail to load, the service stays up in
"fallback mode" (is_operational() returns False) instead of crashing —
consistent with the fallback-heuristic philosophy already used in
predictor.py and the Node.js mlService.js bridge.
"""
import json
import logging
import os
import threading
from pathlib import Path
from typing import Any, Dict, Optional

import joblib

logger = logging.getLogger("viscqai.registry")

# ── PATHS ─────────────────────────────────────────────────────
MODELS_DIR = Path(os.getenv("MODELS_DIR", "./models"))

# ── IN-MEMORY STATE ──────────────────────────────────────────
_lock = threading.Lock()

_state: Dict[str, Any] = {
    "classifier": None,
    "regressor": None,
    "anomaly": None,
    "scaler": None,
    "versions": {"classifier": None, "regressor": None, "anomaly": None},
    "model_card": None,
    "feature_importance": {"classifier": None, "regressor": None},
    "operational": False,
}


# ── LOADING ───────────────────────────────────────────────────
def load_models() -> bool:
    """
    Load all model artefacts from MODELS_DIR.
    Called once at service startup (see main.py lifespan).

    Returns
    -------
    bool — True if classifier + regressor + anomaly all loaded
           successfully, False otherwise (service runs in
           fallback_heuristic mode).
    """
    with _lock:
        ok = True

        ok &= _load_artefact("classifier", "model_classifier_v1.pkl", "v1")
        ok &= _load_artefact("regressor", "model_regressor_v1.pkl", "v1")
        ok &= _load_artefact("anomaly", "model_anomaly_v1.pkl", "v1")

        # Scaler is required for the anomaly model to be usable
        scaler_path = MODELS_DIR / "anomaly_scaler_v1.pkl"
        if scaler_path.exists():
            try:
                _state["scaler"] = joblib.load(scaler_path)
            except Exception as e:
                logger.error(f"Failed to load anomaly_scaler_v1.pkl: {e}")
                ok = False
        else:
            logger.warning(f"Scaler not found: {scaler_path}")
            ok = False

        _state["model_card"] = _load_json("model_card.json")
        _state["feature_importance"]["classifier"] = _load_json("feature_importance_classifier.json")
        _state["feature_importance"]["regressor"] = _load_json("feature_importance_regressor.json")

        _state["operational"] = ok
        return ok


def _load_artefact(model_type: str, filename: str, version: str) -> bool:
    path = MODELS_DIR / filename
    if not path.exists():
        logger.warning(f"Model artefact not found: {path}")
        return False
    try:
        _state[model_type] = joblib.load(path)
        _state["versions"][model_type] = version
        logger.info(f"Loaded {model_type} ({version}) from {path}")
        return True
    except Exception as e:
        logger.error(f"Failed to load {model_type} from {path}: {e}")
        return False


def _load_json(filename: str) -> Optional[Dict]:
    path = MODELS_DIR / filename
    if not path.exists():
        return None
    try:
        with open(path) as f:
            return json.load(f)
    except Exception as e:
        logger.warning(f"Failed to load {filename}: {e}")
        return None


def reload_model(model_type: str, version: str) -> bool:
    """
    Hot-swap a single model to a new version after retraining.
    Called by retrainer.py once a retrain job completes.

    Looks for model_{model_type}_{version}.pkl in MODELS_DIR
    (retrainer.py saves new artefacts there before calling this).
    """
    filename_map = {
        "classifier": f"model_classifier_{version}.pkl",
        "regressor": f"model_regressor_{version}.pkl",
        "anomaly": f"model_anomaly_{version}.pkl",
    }
    if model_type not in filename_map:
        logger.error(f"Unknown model_type for reload: {model_type}")
        return False

    path = MODELS_DIR / filename_map[model_type]
    if not path.exists():
        logger.error(f"Cannot hot-swap {model_type} — artefact not found: {path}")
        return False

    with _lock:
        try:
            _state[model_type] = joblib.load(path)
            _state["versions"][model_type] = version

            if model_type == "anomaly":
                scaler_path = MODELS_DIR / f"anomaly_scaler_{version}.pkl"
                if scaler_path.exists():
                    _state["scaler"] = joblib.load(scaler_path)

            fi_path = MODELS_DIR / f"feature_importance_{model_type}.json"
            if fi_path.exists():
                with open(fi_path) as f:
                    _state["feature_importance"][model_type] = json.load(f)

            _state["operational"] = all(
                _state[m] is not None for m in ("classifier", "regressor", "anomaly")
            )
            logger.info(f"Hot-swapped {model_type} → {version}")
            return True
        except Exception as e:
            logger.error(f"Hot-swap failed for {model_type} {version}: {e}")
            return False


# ── ACCESSORS ─────────────────────────────────────────────────
def is_operational() -> bool:
    return _state["operational"]


def get_classifier():
    return _state["classifier"]


def get_regressor():
    return _state["regressor"]


def get_anomaly():
    return _state["anomaly"]


def get_scaler():
    return _state["scaler"]


def get_versions() -> Dict[str, Optional[str]]:
    return dict(_state["versions"])


def get_model_card() -> Optional[Dict]:
    return _state["model_card"]


def get_feature_importance(model_type: str) -> Optional[Dict[str, float]]:
    return _state["feature_importance"].get(model_type)
