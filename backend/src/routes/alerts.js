// ViscQ.ai — Alerts Routes
const router = require('express').Router();
const prisma = require('../db/client');
const { authenticate } = require('../middleware/auth');

// GET /api/v1/alerts
router.get('/', authenticate, async (req, res) => {
  try {
    const { vessel_id, status } = req.query;
    const where = {};
    if (vessel_id) where.vessel_id = vessel_id;
    if (status)    where.status    = status;

    const alerts = await prisma.alert.findMany({
      where,
      orderBy: { raised_at: 'desc' },
      include: { vessel: { select: { name: true } } },
    });

    const data = alerts.map(a => ({
      ...a,
      vessel_name: a.vessel?.name,
      vessel: undefined,
    }));

    res.json({ status: 'success', data });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// PATCH /api/v1/alerts/:alert_id/acknowledge
router.patch('/:alert_id/acknowledge', authenticate, async (req, res) => {
  try {
    const alert = await prisma.alert.update({
      where: { alert_id: req.params.alert_id },
      data: {
        status:           'acknowledged',
        acknowledged_at:  new Date(),
        acknowledged_by:  req.body.acknowledged_by || req.user.name,
      },
    });
    res.json({ status: 'success', data: alert });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

module.exports = router;
