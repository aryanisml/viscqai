// ViscQ.ai — Vessels Routes
const router = require('express').Router();
const prisma = require('../db/client');
const { authenticate } = require('../middleware/auth');

// GET /api/v1/vessels  — all vessels with latest prediction
router.get('/', authenticate, async (req, res) => {
  try {
    const vessels = await prisma.vessel.findMany({
      where: { active: true },
      orderBy: { vessel_id: 'asc' },
    });

    const result = await Promise.all(vessels.map(async (v) => {
      // Latest reading
      const latest = await prisma.sensorReading.findFirst({
        where:   { vessel_id: v.vessel_id, sensor_gap: false },
        orderBy: { recorded_at: 'desc' },
      });

      // Latest prediction
      const prediction = await prisma.modelPrediction.findFirst({
        where:   { vessel_id: v.vessel_id },
        orderBy: { predicted_at: 'desc' },
      });

      const healthScore = prediction?.health_score ??
        (latest?.health_status === 'healthy' ? 85 :
         latest?.health_status === 'watch'   ? 55 : 25);

      return {
        vessel_id:              v.vessel_id,
        vessel_name:            v.name,
        vessel_type:            v.vessel_type,
        engine_model:           v.engine_model,
        health_status:          latest?.health_status || 'unknown',
        health_score:           healthScore,
        days_to_replacement:    latest?.days_to_replacement ?? null,
        replacement_within_14d: latest?.replacement_within_14d ?? false,
        active:                 v.active,
        shap_values:            prediction?.shap_values || [],
        latest_reading:         latest,
      };
    }));

    res.json({ status: 'success', data: result });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// GET /api/v1/vessels/:vessel_id
router.get('/:vessel_id', authenticate, async (req, res) => {
  try {
    const vessel = await prisma.vessel.findUnique({
      where: { vessel_id: req.params.vessel_id },
    });
    if (!vessel) return res.status(404).json({ status: 'error', message: 'Vessel not found' });

    const latest = await prisma.sensorReading.findFirst({
      where:   { vessel_id: vessel.vessel_id, sensor_gap: false },
      orderBy: { recorded_at: 'desc' },
    });

    const prediction = await prisma.modelPrediction.findFirst({
      where:   { vessel_id: vessel.vessel_id },
      orderBy: { predicted_at: 'desc' },
    });

    res.json({
      status: 'success',
      data: {
        ...vessel,
        vessel_name:    vessel.name,
        latest_reading: latest,
        shap_values:    prediction?.shap_values || [],
        health_score:   prediction?.health_score ?? 50,
        health_status:  latest?.health_status || 'unknown',
        days_to_replacement: latest?.days_to_replacement ?? null,
      },
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// GET /api/v1/vessels/:vessel_id/trend?days=14&parameter=viscosity_cst
router.get('/:vessel_id/trend', authenticate, async (req, res) => {
  try {
    const days  = parseInt(req.query.days) || 14;
    const since = new Date(Date.now() - days * 24 * 3600 * 1000);

    const readings = await prisma.sensorReading.findMany({
      where: {
        vessel_id:   req.params.vessel_id,
        recorded_at: { gte: since },
        sensor_gap:  false,
      },
      orderBy: { recorded_at: 'asc' },
      take: days * 4 + 20, // 6-hourly + buffer
    });

    res.json({ status: 'success', data: readings });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

module.exports = router;
