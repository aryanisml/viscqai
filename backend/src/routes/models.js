// ViscQ.ai — Models Routes
const router = require('express').Router();
const prisma = require('../db/client');
const { authenticate, requireRole } = require('../middleware/auth');
const { triggerRetrain } = require('../services/continuousLearning');
const { v4: uuidv4 } = require('uuid');

// GET /api/v1/models
router.get('/', authenticate, async (req, res) => {
  try {
    const models = await prisma.modelArtefact.findMany({ orderBy: { trained_at: 'desc' } });
    res.json({ status: 'success', data: models });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/v1/models/retrain
router.post('/retrain', authenticate, requireRole('admin', 'operator'), async (req, res) => {
  try {
    const { model_type = 'all' } = req.body;
    const jobId = uuidv4();

    // Fire and forget — actual retraining is done by the Python ML service
    triggerRetrain(model_type, jobId)
      .catch(err => require('../utils/logger').warn(`Retrain trigger failed: ${err.message}`));

    res.status(202).json({
      status: 'success',
      data: { job_id: jobId, model_type, status: 'queued', message: 'Retraining queued' },
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// GET /api/v1/models/continuous-learning
router.get('/continuous-learning', authenticate, async (req, res) => {
  try {
    const verified_count = await prisma.verifiedReading.count({ where: { used_in_retrain: false } });
    const trigger_at     = parseInt(process.env.CL_TRIGGER_COUNT) || 200;
    const latest_model   = await prisma.modelArtefact.findFirst({
      where:   { model_type: 'classifier', active: true },
      orderBy: { trained_at: 'desc' },
    });

    res.json({
      status: 'success',
      data: {
        enabled:       true,
        verified_count,
        trigger_at,
        last_retrain:  latest_model?.trained_at || null,
        model_version: latest_model?.version || 'v1',
        progress_pct:  Math.min(100, Math.round(verified_count / trigger_at * 100)),
      },
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// PATCH /api/v1/models/anomaly/threshold
router.patch('/anomaly/threshold', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const { contamination } = req.body;
    if (!contamination || contamination < 0.01 || contamination > 0.5) {
      return res.status(400).json({ status: 'error', message: 'contamination must be between 0.01 and 0.50' });
    }
    // Store new threshold — picked up by ML service on next request
    const model = await prisma.modelArtefact.findFirst({
      where: { model_type: 'anomaly', active: true },
    });
    if (model) {
      await prisma.modelArtefact.update({
        where: { model_id: model.model_id },
        data:  { metrics: { ...model.metrics, contamination: parseFloat(contamination) } },
      });
    }
    res.json({ status: 'success', data: { contamination: parseFloat(contamination) } });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

module.exports = router;
