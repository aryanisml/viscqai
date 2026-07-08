# ViscQ.ai — React Frontend

Phase 2 of the ViscQ.ai production build.

## Stack

| Layer | Technology |
|---|---|
| Framework | React 18 + TypeScript |
| Routing | React Router v6 |
| State | Zustand (global) + React Query (server) |
| Charts | Recharts |
| Forms | React Hook Form |
| HTTP client | Axios |
| Styling | CSS custom properties (design tokens) |

## Getting started

```bash
npm install
npm start
```

Opens on http://localhost:3000. Demo credentials: `vijay.r@globallogic.com` / `demo1234`

## Switching from mock to live API

In `.env`:
```
REACT_APP_API_URL=http://localhost:4000/api/v1
REACT_APP_USE_MOCK=false
```

Phase 3 (Node.js API) must be running first.

## Pages

| Route | Page |
|---|---|
| /login | Login |
| /dashboard | Dashboard — cost ticker, stat cards, vessel grid, multi-metric chart, SHAP panel |
| /alerts | Alerts with scheduler / trend / false alarm modals |
| /sensor | Sensor data table with filters |
| /historical | Historical data — day / month / year calendar views |
| /csv-files | CSV file manager with upload |
| /upload | Manual reading injection + bulk upload |
| /models | Model cards, confusion matrix, threshold control, retrain |
| /scenarios | Demo scenario switcher with replay speed control |
| /profile | Profile and API connection status |

## Multi-metric dashboard

The dashboard includes a parameter switcher (radio buttons) allowing the presenter to view trend charts for:
- Viscosity (primary)
- Total Acid Number
- Fe particles
- Temperature
- Cu particles
- Base Number

All use data from the existing synthetic dataset — no additional data needed.

## Continuous learning

The Upload page marks manual lab readings with `reading_source: 'lab'` and `lab_reading: true`. These flow through to the Node.js API (Phase 3) and trigger model recalibration every 200 verified readings.

## Notes for Phase 3

All API calls are in `src/services/api.ts`. Switch `REACT_APP_USE_MOCK=false` and point `REACT_APP_API_URL` at the Node.js server. No other changes needed.

---

**Author:** Vijay R. · Product Manager · GlobalLogic  
**Phase:** 2 of 5  
**Status:** Complete — ready for Phase 3 (Node.js API)
