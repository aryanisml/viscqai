// ─────────────────────────────────────────────────────────────
// ViscQ.ai — Scenarios Routes
// ─────────────────────────────────────────────────────────────
const scenRouter = require('express').Router();
const prisma     = require('../db/client');
const { authenticate } = require('../middleware/auth');

// GET /api/v1/scenarios/active
scenRouter.get('/active', authenticate, async (req, res) => {
  try {
    const session = await prisma.scenarioSession.findFirst({ orderBy: { applied_at: 'desc' } });
    res.json({ status: 'success', data: session || { active_scenario: 'a', replay_speed: 1.0 } });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/v1/scenarios/apply
scenRouter.post('/apply', authenticate, async (req, res) => {
  try {
    const { scenario, speed = 1.0 } = req.body;
    if (!['a','b','c'].includes(scenario)) {
      return res.status(400).json({ status: 'error', message: 'scenario must be a, b, or c' });
    }
    const session = await prisma.scenarioSession.create({
      data: { active_scenario: scenario, replay_speed: parseFloat(speed), applied_by: req.user.name },
    });
    res.json({ status: 'success', data: session });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/v1/scenarios/reset
scenRouter.post('/reset', authenticate, async (req, res) => {
  try {
    const session = await prisma.scenarioSession.create({
      data: { active_scenario: 'a', replay_speed: 1.0, applied_by: req.user.name },
    });
    res.json({ status: 'success', data: session });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

module.exports = scenRouter;
