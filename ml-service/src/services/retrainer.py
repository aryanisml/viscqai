"""
ViscQ.ai ML Service — Retraining Service
==========================================
Handles model retraining jobs triggered by:
  - Manual retrain from the Models page
  - Continuous learning trigger (200 verified readings)

Runs in a background thread to keep the API responsive.
On completion, hot-swaps the new model artefacts and
notifies the Node.js API to promote the new version.
"""
import os
import logging
import threading
import json
from pathlib import Path
from datetime import datetime
from typing import Dict, Any, Optional

import numpy as np
import pandas as pd
import joblib
from sklearn.ensemble import (
    GradientBoostingClassifier, GradientBoostingRegressor, IsolationForest
)
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import (
    f1_score, precision_score, recall_score, accuracy_score,
    mean_absolute_error, mean_squared_error, r2_score
)

from src.models.registry import reload_model, MODELS_DIR
from src.services.features import FEATURE_COLS, PARAMS

logger = logging.getLogger("viscqai.retrain")

TRAINING_DATA_PATH = Path(os.getenv("TRAINING_DATA_PATH", "./data/feature_engineered_dataset.csv"))
VERIFIED_DATA_PATH = Path(os.getenv("VERIFIED_READINGS_PATH", "./data/verified_readings.csv"))
NODE_API_URL       = os.getenv("NODE_API_URL", "http://localhost:4000")
NODE_API_TOKEN     = os.getenv("NODE_API_TOKEN", "internal_service_token")

# Job state registry
_jobs: Dict[str, Dict] = {}
_jobs_lock = threading.Lock()


def get_job_status(job_id: str) -> Optional[Dict]:
    return _jobs.get(job_id)


def enqueue_retrain(model_type: str, job_id: str) -> Dict:
    """
    Enqueue a retrain job and run it in a background thread.
    Returns immediately with job metadata.
    """
    job = {
        "job_id":     job_id,
        "model_type": model_type,
        "status":     "queued",
        "progress":   0,
        "message":    "Job queued",
        "started_at": datetime.utcnow().isoformat(),
        "completed_at": None,
        "metrics":    {},
    }
    with _jobs_lock:
        _jobs[job_id] = job

    thread = threading.Thread(
        target=_run_retrain_job,
        args=(job_id, model_type),
        daemon=True,
    )
    thread.start()
    logger.info(f"Retrain job {job_id} enqueued for {model_type}")
    return job


def _update_job(job_id: str, **kwargs):
    with _jobs_lock:
        if job_id in _jobs:
            _jobs[job_id].update(kwargs)


def _run_retrain_job(job_id: str, model_type: str):
    """Main retraining worker. Runs in a background thread."""
    try:
        _update_job(job_id, status="running", progress=5, message="Loading dataset…")
        df = _load_training_data()
        if df is None or len(df) < 200:
            _update_job(job_id, status="failed", message="Insufficient training data")
            return

        _update_job(job_id, progress=20, message="Engineering features…")
        X, y_clf, y_reg = _prepare_matrices(df)
        if X is None:
            _update_job(job_id, status="failed", message="Feature preparation failed")
            return

        # Temporal split — same logic as training script
        n = len(df)
        train_end = int(n * 0.60)
        val_end   = int(n * 0.75)
        X_train, X_val, X_test = X[:train_end], X[train_end:val_end], X[val_end:]
        yc_train = y_clf[:train_end]; yc_test = y_clf[val_end:]
        yr_train = y_reg[:train_end]; yr_test = y_reg[val_end:]

        metrics_all = {}

        # Determine which models to retrain
        types = ["classifier", "regressor", "anomaly"] if model_type == "all" else [model_type]

        total_steps = len(types)
        for step_i, mtype in enumerate(types):
            step_pct = 25 + int((step_i / total_steps) * 60)
            _update_job(job_id, progress=step_pct, message=f"Training {mtype}…")

            if mtype == "classifier":
                metrics = _train_classifier(X_train, yc_train, X_test, yc_test)
                metrics_all["classifier"] = metrics

            elif mtype == "regressor":
                # Filter to non-null rul targets
                mask_tr = ~np.isnan(yr_train); mask_te = ~np.isnan(yr_test)
                if mask_tr.sum() > 50:
                    metrics = _train_regressor(
                        X_train[mask_tr], yr_train[mask_tr],
                        X_test[mask_te], yr_test[mask_te],
                    )
                    metrics_all["regressor"] = metrics

            elif mtype == "anomaly":
                # Train only on healthy rows
                normal_mask = df.iloc[:train_end]["health_status"] == "healthy"
                X_normal = X_train[normal_mask.values] if normal_mask.sum() > 50 else X_train
                metrics = _train_anomaly(X_normal, X_test, y_clf[val_end:])
                metrics_all["anomaly"] = metrics

        _update_job(job_id, progress=90, message="Saving artefacts…")

        # Determine new version
        existing_v = _get_current_version(model_type)
        new_version = _bump_version(existing_v)

        # Hot-swap loaded models
        for mtype in types:
            if reload_model(mtype, new_version):
                logger.info(f"Hot-swapped {mtype} to {new_version}")

        # Notify Node.js API
        _notify_node_api(model_type, new_version, metrics_all)

        _update_job(
            job_id,
            status="complete",
            progress=100,
            message=f"Retrain complete — {model_type} promoted to {new_version}",
            completed_at=datetime.utcnow().isoformat(),
            metrics=metrics_all,
        )
        logger.info(f"Retrain job {job_id} completed — {model_type} → {new_version}")

    except Exception as e:
        logger.error(f"Retrain job {job_id} failed: {e}", exc_info=True)
        _update_job(job_id, status="failed", message=str(e))


def _load_training_data() -> Optional[pd.DataFrame]:
    """Load base training data + any verified readings."""
    dfs = []

    if TRAINING_DATA_PATH.exists():
        try:
            dfs.append(pd.read_csv(TRAINING_DATA_PATH))
            logger.info(f"Loaded base training data: {len(dfs[0])} rows")
        except Exception as e:
            logger.error(f"Could not load training data: {e}")

    if VERIFIED_DATA_PATH.exists():
        try:
            vdf = pd.read_csv(VERIFIED_DATA_PATH)
            dfs.append(vdf)
            logger.info(f"Loaded verified readings: {len(vdf)} rows")
        except Exception as e:
            logger.warning(f"Could not load verified readings: {e}")

    if not dfs:
        return None

    df = pd.concat(dfs, ignore_index=True).sort_values("recorded_at").reset_index(drop=True)
    return df


def _prepare_matrices(df: pd.DataFrame):
    """Build feature matrix X and target vectors y_clf, y_reg."""
    # Keep only columns that exist and are numeric
    available = [c for c in FEATURE_COLS if c in df.columns]
    if len(available) < len(PARAMS):
        logger.warning(f"Only {len(available)}/{len(FEATURE_COLS)} feature cols available")

    # Fill missing feature cols with 0
    for c in FEATURE_COLS:
        if c not in df.columns:
            df[c] = 0.0

    df_clean = df[FEATURE_COLS + ["replacement_within_14d", "days_to_replacement", "health_status"]].copy()
    df_clean = df_clean.dropna(subset=PARAMS[:4])  # require at least the 4 main params

    X     = df_clean[FEATURE_COLS].fillna(0).values.astype(np.float64)
    y_clf = df_clean["replacement_within_14d"].fillna(0).values.astype(int)
    y_reg = df_clean["days_to_replacement"].values.astype(np.float64)

    return X, y_clf, y_reg


def _train_classifier(X_tr, y_tr, X_te, y_te) -> Dict:
    clf = GradientBoostingClassifier(
        n_estimators=180, max_depth=4, learning_rate=0.08,
        subsample=0.85, min_samples_leaf=12, random_state=42,
    )
    clf.fit(X_tr, y_tr)
    y_pred = clf.predict(X_te)
    metrics = {
        "f1_score":  round(float(f1_score(y_te, y_pred, zero_division=0)), 4),
        "precision": round(float(precision_score(y_te, y_pred, zero_division=0)), 4),
        "recall":    round(float(recall_score(y_te, y_pred, zero_division=0)), 4),
        "accuracy":  round(float(accuracy_score(y_te, y_pred)), 4),
        "training_rows": len(X_tr),
    }
    _save_artefact(clf, "classifier", _get_next_version("classifier"))
    _save_feature_importance(clf.feature_importances_, "classifier")
    logger.info(f"Classifier retrained — F1={metrics['f1_score']}")
    return metrics


def _train_regressor(X_tr, y_tr, X_te, y_te) -> Dict:
    reg = GradientBoostingRegressor(
        n_estimators=180, max_depth=4, learning_rate=0.08,
        subsample=0.85, min_samples_leaf=12, random_state=42,
    )
    reg.fit(X_tr, y_tr)
    y_pred = np.clip(reg.predict(X_te), 0, None)
    metrics = {
        "mae_days":      round(float(mean_absolute_error(y_te, y_pred)), 3),
        "rmse_days":     round(float(np.sqrt(mean_squared_error(y_te, y_pred))), 3),
        "r2":            round(float(r2_score(y_te, y_pred)), 4),
        "training_rows": len(X_tr),
    }
    _save_artefact(reg, "regressor", _get_next_version("regressor"))
    _save_feature_importance(reg.feature_importances_, "regressor")
    logger.info(f"Regressor retrained — MAE={metrics['mae_days']}d R²={metrics['r2']}")
    return metrics


def _train_anomaly(X_normal, X_te, y_te_clf) -> Dict:
    scaler = StandardScaler()
    X_norm_s = scaler.fit_transform(X_normal)
    iso = IsolationForest(
        n_estimators=200, contamination=0.05,
        max_samples=0.8, random_state=42,
    )
    iso.fit(X_norm_s)
    # Evaluate on test rows flagged as false alarms
    # (y_te_clf == 0 and anomaly_flag — use available data)
    catch_rate = 0.0
    X_te_s = scaler.transform(X_te[:200]) if len(X_te) > 0 else X_norm_s[:10]
    preds  = iso.predict(X_te_s)
    catch_rate = float((preds == -1).mean())

    metrics = {
        "catch_rate":          round(catch_rate, 4),
        "contamination":       0.05,
        "training_rows":       len(X_normal),
    }
    _save_artefact(iso, "anomaly", _get_next_version("anomaly"))
    joblib.dump(scaler, MODELS_DIR / f"anomaly_scaler_{_get_next_version('anomaly')}.pkl")
    logger.info(f"Anomaly model retrained — catch_rate={catch_rate:.1%}")
    return metrics


def _save_artefact(model, model_type: str, version: str):
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    path = MODELS_DIR / f"model_{model_type}_{version}.pkl"
    joblib.dump(model, path)
    logger.info(f"Saved artefact: {path}")


def _save_feature_importance(importances: np.ndarray, model_type: str):
    fi = {FEATURE_COLS[i]: float(v) for i, v in enumerate(importances) if i < len(FEATURE_COLS)}
    fi_sorted = dict(sorted(fi.items(), key=lambda x: x[1], reverse=True))
    path = MODELS_DIR / f"feature_importance_{model_type}.json"
    with open(path, "w") as f:
        json.dump(fi_sorted, f, indent=2)


def _get_current_version(model_type: str) -> str:
    from src.models.registry import get_versions
    versions = get_versions()
    return versions.get(model_type if model_type != "all" else "classifier", "v1")


def _get_next_version(model_type: str) -> str:
    current = _get_current_version(model_type)
    try:
        num = int(current.replace("v", ""))
        return f"v{num + 1}"
    except ValueError:
        return "v2"


def _bump_version(current: str) -> str:
    return _get_next_version(current)


def _notify_node_api(model_type: str, version: str, metrics: Dict):
    """POST to Node.js API to update model artefact records."""
    try:
        import urllib.request, json as json_mod
        url  = f"{NODE_API_URL}/api/v1/internal/model-promoted"
        data = json_mod.dumps({
            "model_type": model_type,
            "version":    version,
            "metrics":    metrics,
        }).encode()
        req = urllib.request.Request(
            url, data=data,
            headers={
                "Content-Type":  "application/json",
                "Authorization": f"Bearer {NODE_API_TOKEN}",
            },
            method="POST",
        )
        urllib.request.urlopen(req, timeout=5)
        logger.info(f"Notified Node.js API: {model_type} promoted to {version}")
    except Exception as e:
        logger.warning(f"Could not notify Node.js API after retrain: {e}")
