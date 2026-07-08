// ViscQ.ai — ML Service Client
// Calls the Python FastAPI inference service (Phase 4)
// Falls back gracefully if the service is unavailable
const fetch  = require('node-fetch');
const prisma = require('../db/client');
const logger = require('../utils/logger');

const ML_URL     = process.env.ML_SERVICE_URL    || 'http://localhost:8000';
const ML_TIMEOUT = parseInt(process.env.ML_SERVICE_TIMEOUT_MS) || 10000;

// ── FEATURE ENGINEERING ───────────────────────────────────────
// Mirrors the Python feature engineering in train_models.py
// Used to build the inference payload from a raw reading
async function buildFeatureVector(reading) {
  // Fetch recent readings for rolling features
  const since = new Date(new Date(reading.recorded_at).getTime() - 28 * 24 * 3600 * 1000);
  const recent = await prisma.sensorReading.findMany({
    where: {
      vessel_id:   reading.vessel_id,
      recorded_at: { gte: since, lte: reading.recorded_at },
      sensor_gap:  false,
    },
    orderBy: { recorded_at: 'asc' },
    take: 200,
  });

  const params = ['viscosity_cst', 'temperature_c', 'tan', 'fe_ppm', 'cu_ppm', 'water_pct', 'base_number'];

  const features = {
    // Raw parameters
    viscosity_cst: reading.viscosity_cst,
    temperature_c: reading.temperature_c,
    tan:           reading.tan,
    fe_ppm:        reading.fe_ppm,
    cu_ppm:        reading.cu_ppm,
    water_pct:     reading.water_pct,
    base_number:   reading.base_number,
    engine_hours:  reading.engine_hours,
    service_life_frac: reading.service_life_frac || 0,
    // Interaction terms
    visc_temp_x: (reading.viscosity_cst || 0) * (reading.temperature_c || 0),
    visc_tan_x:  (reading.viscosity_cst || 0) * (reading.tan || 0),
    hours_since_chg: reading.engine_hours,
  };

  // Rolling averages and rate of change
  params.forEach(p => {
    const values = recent.map(r => r[p]).filter(v => v !== null && v !== undefined);
    const last7  = values.slice(-7);
    const last28 = values.slice(-28);

    features[`${p}_r7`]    = last7.length  ? last7.reduce((a, b) => a + b, 0)  / last7.length  : features[p];
    features[`${p}_r28`]   = last28.length ? last28.reduce((a, b) => a + b, 0) / last28.length : features[p];
    features[`${p}_roc7`]  = values.length >= 7  ? (values[values.length-1] || 0) - (values[values.length-7]  || 0) : 0;
    features[`${p}_roc28`] = values.length >= 28 ? (values[values.length-1] || 0) - (values[values.length-28] || 0) : 0;
  });

  return features;
}

// ── FALLBACK PREDICTION ───────────────────────────────────────
// Used when ML service is unavailable — rule-based heuristic
function fallbackPrediction(reading) {
  const v   = reading.viscosity_cst || 0;
  const tan = reading.tan           || 0;
  const fe  = reading.fe_ppm        || 0;

  const replaceScore =
    (v   >= 90 ? 0.35 : v   >= 80 ? 0.15 : 0) +
    (tan >= 3.0 ? 0.35 : tan >= 1.8 ? 0.15 : 0) +
    (fe  >= 50  ? 0.30 : fe  >= 30  ? 0.10 : 0);

  const replacement_needed   = replaceScore >= 0.60;
  const days_to_replacement  = replacement_needed ? Math.round((1 - replaceScore) * 14) : Math.round(60 * (1 - replaceScore));
  const health_score         = Math.round(100 - replaceScore * 100);
  const anomaly_score        = reading.false_alarm_flag ? 0.85 : 0.12;
  const alert_suppressed     = anomaly_score > 0.7 && !replacement_needed;

  const shap_values = [
    { feature: 'viscosity_cst', label: 'Viscosity',        value: Math.min(0.99, v / 100) },
    { feature: 'tan',           label: 'Total acid number', value: Math.min(0.99, tan / 4) },
    { feature: 'fe_ppm',        label: 'Fe particles',      value: Math.min(0.99, fe / 80) },
    { feature: 'engine_hours',  label: 'Engine hours',      value: Math.min(0.99, (reading.engine_hours || 0) / 3000) },
    { feature: 'temperature_c', label: 'Temperature',       value: Math.min(0.99, (reading.temperature_c || 70) / 100) },
  ];

  return {
    replacement_needed,
    confidence: replaceScore,
    days_to_replacement,
    health_score,
    anomaly_score,
    alert_suppressed,
    shap_values,
    source: 'fallback_heuristic',
  };
}

// ── MAIN INFERENCE FUNCTION ───────────────────────────────────
async function runInference(reading) {
  if (!reading.vessel_id || reading.sensor_gap) return;

  let prediction;
  try {
    const features = await buildFeatureVector(reading);

    const controller = new AbortController();
    const timeout    = setTimeout(() => controller.abort(), ML_TIMEOUT);

    const response = await fetch(`${ML_URL}/predict/full`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ vessel_id: reading.vessel_id, features }),
      signal:  controller.signal,
    });
    clearTimeout(timeout);

    if (!response.ok) throw new Error(`ML service returned ${response.status}`);
    prediction = await response.json();
    prediction.source = 'ml_service';
  } catch (err) {
    // ML service unavailable — use heuristic fallback
    logger.warn(`ML service unavailable, using fallback: ${err.message}`);
    prediction = fallbackPrediction(reading);
  }

  // Determine health status
  const health_status =
    prediction.replacement_needed         ? 'replace' :
    (reading.viscosity_cst >= 80 ||
     reading.tan >= 1.8 ||
     reading.fe_ppm >= 30)               ? 'watch' : 'healthy';

  // Store prediction
  await prisma.modelPrediction.create({
    data: {
      vessel_id:            reading.vessel_id,
      replacement_needed:   prediction.replacement_needed,
      days_to_replacement:  prediction.days_to_replacement,
      health_score:         prediction.health_score,
      anomaly_score:        prediction.anomaly_score,
      alert_suppressed:     prediction.alert_suppressed,
      confidence:           prediction.confidence,
      shap_values:          prediction.shap_values,
      model_version:        prediction.model_version || 'v1',
    },
  });

  // Update reading with labels
  await prisma.sensorReading.update({
    where: { reading_id: reading.reading_id },
    data: {
      health_status,
      days_to_replacement:    prediction.days_to_replacement,
      replacement_within_14d: (prediction.days_to_replacement || 999) <= 14,
    },
  });

  // Create alert if needed
  if (prediction.replacement_needed && !prediction.alert_suppressed) {
    await createAlertIfNotExists(reading, prediction, health_status);
  } else if (prediction.alert_suppressed) {
    await createSuppressedAlert(reading, prediction);
  }

  logger.info(`Inference complete: ${reading.vessel_id} → ${health_status} (${prediction.source})`);
  return prediction;
}

async function createAlertIfNotExists(reading, prediction, health_status) {
  // Don't duplicate active alerts for same vessel
  const existing = await prisma.alert.findFirst({
    where: { vessel_id: reading.vessel_id, status: 'active', severity: { in: ['urgent', 'watch'] } },
  });
  if (existing) return;

  const severity = health_status === 'replace' ? 'urgent' : 'watch';
  await prisma.alert.create({
    data: {
      vessel_id:    reading.vessel_id,
      severity,
      title:        `${severity === 'urgent' ? 'Urgent' : 'Watch'} — oil ${severity === 'urgent' ? 'replacement required' : 'degradation detected'} · ${reading.vessel_id}`,
      description:  `Viscosity (${reading.viscosity_cst} cSt), TAN (${reading.tan}), Fe particles (${reading.fe_ppm} ppm). Model confidence: ${Math.round((prediction.confidence || 0) * 100)}%.`,
      triggered_by: ['viscosity_cst', 'tan', 'fe_ppm'].filter(p => reading[p]),
      confidence:   prediction.confidence || 0,
      shap_values:  prediction.shap_values || [],
    },
  });
}

async function createSuppressedAlert(reading, prediction) {
  await prisma.alert.create({
    data: {
      vessel_id:         reading.vessel_id,
      severity:          'suppressed',
      status:            'suppressed',
      title:             `False alarm suppressed — ${reading.vessel_id}`,
      description:       `Viscosity spiked but cross-parameter signals stable. Anomaly score: ${prediction.anomaly_score?.toFixed(2)}.`,
      triggered_by:      ['viscosity_cst'],
      confidence:        prediction.anomaly_score || 0,
      anomaly_confidence: prediction.anomaly_score,
      suppressed_reason: 'Single-parameter anomaly — cross-parameter signals stable',
      shap_values:       [],
    },
  });
}

module.exports = { runInference, buildFeatureVector, fallbackPrediction };
