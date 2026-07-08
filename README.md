# ViscQ.ai — Complete Stack

Predictive oil maintenance platform for marine vessel engines.

> **New to this repo?** See [INSTALL.md](INSTALL.md) for a full step-by-step setup guide for both Windows and Mac, including Docker Desktop installation and troubleshooting.

---

## What is in this repository

```
viscqai/
├── frontend/                React 18 + TypeScript frontend
├── backend/                 Node.js 20 + Express API
├── ml-service/              Python 3.11 + FastAPI ML service
├── data-modeling/
│   ├── data/                 Synthetic training dataset (CSV files)
│   ├── models/                Trained model artefacts (.pkl files)
│   └── train_models.py        Model training pipeline
├── docker/
│   ├── api/                 Dockerfile + env for API
│   ├── ml/                  Dockerfile + env for ML service
│   ├── frontend/             Dockerfile + Nginx config
│   ├── db/                   PostgreSQL init SQL
│   └── test/
│       └── integration.js     End-to-end integration test script
├── docker-compose.yml        Full stack definition
├── .env.example              Master environment template
├── INSTALL.md                 Step-by-step setup guide (Windows + Mac)
├── AZURE_DEPLOY.md           Azure deployment guide
└── README.md                 This file
```

---

## Quick start (local, one command)

```bash
# 1. Clone / extract the project
cd viscqai

# 2. Copy and configure environment
cp .env.example .env
# Edit .env — at minimum change JWT_SECRET and POSTGRES_PASSWORD

# 3. Start all services
docker compose up --build

# 4. First-time setup (run once, while containers are running)
docker compose exec api npm run setup

# 5. Run integration tests
node docker/test/integration.js

# 6. Open in browser
open http://localhost:3000
```

Login: `vijay.r@globallogic.com` / `demo1234`

---

## Service URLs (local)

| Service | URL | Description |
|---|---|---|
| Frontend | http://localhost:3000 | React app |
| API | http://localhost:4000 | Node.js REST API |
| API docs | http://localhost:4000/health | Health check |
| ML service | http://localhost:8000 | FastAPI inference |
| ML docs | http://localhost:8000/docs | Swagger UI |
| PostgreSQL | localhost:5432 | Database |
| Redis | localhost:6379 | Cache |

---

## Architecture

```
Browser
  │
  └─── Frontend (React, port 3000)
         │  /api/* proxied by Nginx
         │
         └─── API (Node.js, port 4000)
                │
                ├─── PostgreSQL (TimescaleDB, port 5432)
                ├─── Redis (port 6379)
                │
                └─── ML Service (Python FastAPI, port 8000)
                       │
                       └─── Model artefacts (.pkl files)
```

---

## Data flow — how a reading becomes an alert

```
1. Sensor / lab team posts a reading to POST /api/v1/readings
2. API stores the reading in PostgreSQL
3. API calls ML service: POST /predict/full
4. ML service:
     a. Builds feature vector (rolling averages, rate-of-change)
     b. Runs classifier → replacement_needed + confidence
     c. Runs regressor  → days_to_replacement
     d. Runs anomaly    → is this a false alarm?
     e. Returns prediction + SHAP values
5. API stores the prediction in model_predictions table
6. If replacement_needed AND not suppressed → creates an alert
7. Frontend polls /api/v1/vessels and /api/v1/alerts every 30s
8. Dashboard updates automatically
```

---

## Continuous learning flow

```
1. Oil team submits a lab reading via POST /api/v1/readings
   with lab_reading: true or sme_verified: true
2. API buffers it in verified_readings table
3. API checks: has the buffer reached CL_TRIGGER_COUNT (200)?
4. If yes → POST /models/retrain to ML service
5. ML service retrains on base data + verified readings
6. New model artefacts saved as v2
7. Models hot-swapped in memory (no restart needed)
8. ML service notifies API: PUT /api/v1/internal/model-promoted
9. API updates model_artefacts table: v2 is now active
```

---

## Running without Docker (development)

**Database (required)**
```bash
# Install PostgreSQL locally or use Docker for just the DB:
docker compose up db redis
```

**Backend API**
```bash
cd backend
cp .env.example .env
# Set DATABASE_URL, JWT_SECRET, ML_SERVICE_URL
npm install
npm run setup    # migrations + seed
npm run dev
```

**ML service**
```bash
cd ml-service
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Copy model .pkl files from data-modeling/models/ to ./models/
python main.py
```

**Frontend**
```bash
cd frontend
cp .env.example .env
# Set REACT_APP_API_URL=http://localhost:4000/api/v1
# Set REACT_APP_USE_MOCK=false
npm install
npm start
```

---

## Data modeling

`data-modeling/` holds the source datasets, the trained model artefacts consumed by `ml-service/`, and the training pipeline:

```bash
cd data-modeling
python3 -m venv venv && source venv/bin/activate
pip install -r ../ml-service/requirements.txt scikit-learn pandas numpy joblib
python train_models.py
```

Retrained artefacts land in `data-modeling/models/` — copy the ones you want served into `ml-service/models/` (or mount `data-modeling/models/` directly, as `docker-compose.yml` does).

---

## Useful Docker commands

```bash
# View logs for a specific service
docker compose logs -f api
docker compose logs -f ml
docker compose logs -f db

# Restart a single service
docker compose restart api

# Run a command inside a container
docker compose exec api npm run seed
docker compose exec api npx prisma migrate status

# Stop everything and remove volumes (full reset)
docker compose down -v

# Rebuild a single service
docker compose up --build api
```

For cloud deployment, see `AZURE_DEPLOY.md`.

---

## Stack summary

| Layer | What it is |
|---|---|
| `data-modeling/` | Synthetic data + 3 ML models (classifier, regressor, anomaly) + training pipeline |
| `frontend/` | React frontend — all pages + AI chatbot |
| `backend/` | Node.js API — all endpoints + continuous learning |
| `ml-service/` | Python FastAPI ML inference service + retrainer |
| `docker/` + `docker-compose.yml` | Full-stack orchestration + integration tests + Azure guide |
