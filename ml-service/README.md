# ViscQ.ai — Python ML Inference Service

Phase 4 of the ViscQ.ai production build.

## Stack

| Layer | Technology |
|---|---|
| Framework | FastAPI |
| Server | Uvicorn |
| Models | scikit-learn 1.4 (GradientBoosting + IsolationForest) |
| Serialisation | joblib |
| Validation | Pydantic v2 |

## Quick start

```bash
# 1. Create virtual environment
python3 -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Copy environment file
cp .env.example .env

# 4. Place model artefacts in ./models/
#    Copy from ../data-modeling/models/
#    Required files:
#      model_classifier_v1.pkl
#      model_regressor_v1.pkl
#      model_anomaly_v1.pkl
#      anomaly_scaler_v1.pkl
#      feature_importance_classifier.json
#      feature_importance_regressor.json
#      model_card.json

# 5. Start the service
python main.py

# Or with uvicorn directly:
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

Service runs at `http://localhost:8000`

Interactive API docs: `http://localhost:8000/docs`

## Endpoints

| Method | Path | Description |
|---|---|---|
| GET  | /health | Service health and model status |
| POST | /predict/full | Full pipeline: classifier + regressor + anomaly |
| POST | /predict/classify | Classifier only |
| POST | /predict/rul | Regressor (days remaining) only |
| POST | /predict/anomaly | Anomaly detector only |
| POST | /models/retrain | Trigger retraining job |
| GET  | /models/retrain/{job_id} | Poll job progress |
| GET  | /models/active | Currently loaded model versions |
| GET  | /models/metrics | Performance metrics |
| PATCH | /models/anomaly/threshold | Adjust false alarm sensitivity |

## Fallback mode

If the model `.pkl` files are not in `./models/`, the service starts in **fallback mode** — all prediction endpoints still work using rule-based heuristics derived from the SME-validated thresholds. Responses include `"source": "fallback_heuristic"` so the Node.js API can log the distinction.

This means the Node.js API (Phase 3) and React frontend (Phase 2) work end-to-end even before the Phase 1 model artefacts are placed in this service.

## Continuous learning

When retraining is triggered (either manually or automatically by the CL pipeline):

1. Base training data loaded from `TRAINING_DATA_PATH`
2. Verified readings merged from `VERIFIED_READINGS_PATH`
3. Three models retrained with the same hyperparameters as Phase 1
4. New artefacts saved as `model_{type}_v2.pkl`
5. Models hot-swapped in memory — no restart needed
6. Node.js API notified to update the model_artefacts database record

## Connecting to Node.js API (Phase 3)

In the Node.js API `.env`:
```
ML_SERVICE_URL=http://localhost:8000
```

The Node.js API calls `POST /predict/full` after every sensor reading ingestion.

---

**Author:** Vijay R. · Product Manager · GlobalLogic  
**Phase:** 4 of 5  
**Status:** Complete — ready for Phase 5 (Docker Compose + integration)
