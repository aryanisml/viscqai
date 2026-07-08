"""
ViscQ.ai — Python FastAPI ML Inference Service
================================================
Phase 4 of the ViscQ.ai production build.

Provides:
  POST /predict/full      — full inference pipeline
  POST /predict/classify  — classifier only
  POST /predict/rul       — regressor only
  POST /predict/anomaly   — anomaly detector only
  POST /models/retrain    — trigger retraining
  GET  /models/retrain/:id — job status
  GET  /models/metrics    — model performance
  GET  /health            — service health

Usage
-----
  uvicorn main:app --host 0.0.0.0 --port 8000 --reload
"""
import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()

# ── LOGGING ───────────────────────────────────────────────────
log_level = os.getenv("LOG_LEVEL", "INFO").upper()
logging.basicConfig(
    level=getattr(logging, log_level, logging.INFO),
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("viscqai")

# ── STARTUP / SHUTDOWN ────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    # ── Startup ──────────────────────────────────────────────
    logger.info("=" * 56)
    logger.info("ViscQ.ai ML Inference Service starting up")
    logger.info("=" * 56)

    from src.models.registry import load_models, MODELS_DIR
    logger.info(f"Loading models from: {MODELS_DIR.resolve()}")
    loaded = load_models()

    if loaded:
        logger.info("ML service fully operational — all models loaded")
    else:
        logger.warning("Running in fallback mode — rule-based heuristics active")
        logger.warning(f"Place model .pkl files in: {MODELS_DIR.resolve()}")

    logger.info("ML service ready")
    logger.info("=" * 56)

    yield  # ← application runs here

    # ── Shutdown ─────────────────────────────────────────────
    logger.info("ML service shutting down")


# ── APP ───────────────────────────────────────────────────────
app = FastAPI(
    title="ViscQ.ai ML Inference Service",
    description=(
        "Predictive oil maintenance ML service for marine vessels. "
        "Provides real-time classification, remaining useful life regression, "
        "and false alarm detection using trained scikit-learn models."
    ),
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",       # Swagger UI
    redoc_url="/redoc",
)

# ── CORS ──────────────────────────────────────────────────────
# Only the Node.js API should call this service
# In production, restrict to internal network only
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:4000", "http://api:4000"],
    allow_methods=["GET", "POST", "PATCH"],
    allow_headers=["*"],
)

# ── ROUTERS ───────────────────────────────────────────────────
from src.routers.predict import router as predict_router
from src.routers.models  import router as models_router

app.include_router(predict_router)
app.include_router(models_router)

# ── HEALTH CHECK ──────────────────────────────────────────────
@app.get("/health", tags=["System"])
async def health():
    from src.models.registry import is_operational, get_versions
    return {
        "status":      "ok",
        "service":     "viscqai-ml",
        "version":     "1.0.0",
        "operational": is_operational(),
        "models":      get_versions(),
        "mode":        "ml_service" if is_operational() else "fallback_heuristic",
    }

# ── ROOT ──────────────────────────────────────────────────────
@app.get("/", tags=["System"])
async def root():
    return {
        "service": "ViscQ.ai ML Inference Service",
        "docs":    "/docs",
        "health":  "/health",
        "predict": "/predict/full",
        "retrain": "/models/retrain",
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host=os.getenv("ML_HOST", "0.0.0.0"),
        port=int(os.getenv("ML_PORT", 8000)),
        reload=os.getenv("ENV", "development") == "development",
        log_level=log_level.lower(),
    )
