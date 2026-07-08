# ViscQ.ai — Node.js REST API

Phase 3 of the ViscQ.ai production build.

## Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 20 |
| Framework | Express 4 |
| ORM | Prisma 5 |
| Database | PostgreSQL 16 + TimescaleDB |
| Auth | JWT + bcrypt |
| File uploads | Multer |
| Logging | Winston |

## Quick start

```bash
# 1. Install dependencies
npm install

# 2. Copy environment file and fill in your values
cp .env.example .env

# 3. Generate Prisma client
npx prisma generate

# 4. Run migrations (creates all tables)
npx prisma migrate deploy

# 5. Seed the database
node src/db/seed.js

# 6. Start the server
npm start          # production
npm run dev        # development with auto-reload
```

Server runs at `http://localhost:4000`

## API endpoints

| Method | Path | Description |
|---|---|---|
| POST | /api/v1/auth/login | Login, returns JWT |
| GET  | /api/v1/auth/me | Current user |
| GET  | /api/v1/vessels | All vessels with latest prediction |
| GET  | /api/v1/vessels/:id | Single vessel detail |
| GET  | /api/v1/vessels/:id/trend | Trend data for charts |
| GET  | /api/v1/readings | Sensor readings with filters |
| POST | /api/v1/readings | Inject a single reading |
| POST | /api/v1/readings/bulk | Upload CSV file |
| GET  | /api/v1/readings/history | Day/month/year historical view |
| GET  | /api/v1/alerts | All alerts |
| PATCH | /api/v1/alerts/:id/acknowledge | Acknowledge an alert |
| GET  | /api/v1/schedules | Maintenance schedules |
| POST | /api/v1/schedules | Create a schedule |
| PATCH | /api/v1/schedules/:id | Update a schedule |
| DELETE | /api/v1/schedules/:id | Cancel a schedule |
| GET  | /api/v1/scenarios/active | Active demo scenario |
| POST | /api/v1/scenarios/apply | Apply a scenario |
| POST | /api/v1/scenarios/reset | Reset to Flow A |
| GET  | /api/v1/models | All model artefacts |
| POST | /api/v1/models/retrain | Trigger retraining |
| GET  | /api/v1/models/continuous-learning | CL pipeline status |
| GET  | /api/v1/uploads | CSV file registry |
| DELETE | /api/v1/uploads/:id | Delete a CSV file |
| GET  | /api/v1/dashboard/stats | Dashboard summary stats |
| PATCH | /api/v1/users/:id | Update user profile |

## Connecting the React frontend

In the frontend `.env`:
```
REACT_APP_API_URL=http://localhost:4000/api/v1
REACT_APP_USE_MOCK=false
```

## Continuous learning

Lab readings posted to `POST /api/v1/readings` with `lab_reading: true` or `sme_verified: true` are automatically buffered. When the buffer reaches `CL_TRIGGER_COUNT` (default 200), a retrain job is sent to the Python ML service (Phase 4).

## ML service fallback

If the Python ML service (Phase 4) is not running, the API falls back to a rule-based heuristic predictor. Alerts, predictions, and health scores will still be generated. Switch to the real models by starting the Phase 4 service.

---

**Author:** Vijay R. · Product Manager · GlobalLogic  
**Phase:** 3 of 5  
**Status:** Complete — ready for Phase 4 (Python ML inference service)
