// ViscQ.ai — Dashboard Route
const dashRouter = require('express').Router();
const prisma     = require('../db/client');
const { authenticate } = require('../middleware/auth');

dashRouter.get('/stats', authenticate, async (req, res) => {
  try {
    const [vessels, alerts, session, clCount] = await Promise.all([
      prisma.vessel.findMany({ where: { active: true } }),
      prisma.alert.findMany({ where: { status: { in: ['active', 'suppressed'] } } }),
      prisma.scenarioSession.findFirst({ orderBy: { applied_at: 'desc' } }),
      prisma.verifiedReading.count({ where: { used_in_retrain: false } }),
    ]);

    const activeAlerts     = alerts.filter(a => a.status === 'active').length;
    const urgentAlerts     = alerts.filter(a => a.status === 'active' && a.severity === 'urgent').length;
    const watchAlerts      = alerts.filter(a => a.status === 'active' && a.severity === 'watch').length;
    const suppressedAlerts = alerts.filter(a => a.status === 'suppressed').length;
    const scenLabels       = { a: 'Flow A — gradual degradation', b: 'Flow B — false alarm handled', c: 'Flow C — late detection' };

    // Latest readings for health score average
    const latestReadings = await Promise.all(
      vessels.map(v => prisma.sensorReading.findFirst({
        where: { vessel_id: v.vessel_id, sensor_gap: false },
        orderBy: { recorded_at: 'desc' },
      }))
    );
    const healthScores = latestReadings
      .filter(Boolean)
      .map(r => r.health_status === 'healthy' ? 85 : r.health_status === 'watch' ? 55 : 25);
    const avgHealth = healthScores.length
      ? Math.round(healthScores.reduce((a, b) => a + b, 0) / healthScores.length)
      : 68;

    res.json({
      status: 'success',
      data: {
        vessels_monitored:       vessels.length,
        active_alerts:           activeAlerts,
        alert_breakdown:         `${urgentAlerts} urgent · ${watchAlerts} watch`,
        false_alarms_suppressed: suppressedAlerts,
        false_alarm_note:        'Model correctly filtered',
        avg_health_score:        avgHealth,
        health_score_note:       avgHealth < 60 ? '↓ Below healthy threshold' : '↑ Fleet in good condition',
        cost_avoidance:          activeAlerts * 42000,
        active_scenario_label:   scenLabels[session?.active_scenario || 'a'],
        active_scenario_id:      session?.active_scenario || 'a',
        cl_verified_count:       clCount,
        cl_trigger_at:           parseInt(process.env.CL_TRIGGER_COUNT) || 200,
      },
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

module.exports = dashRouter;
