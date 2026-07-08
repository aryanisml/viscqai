// ViscQ.ai — Maintenance Schedules Routes
const router = require('express').Router();
const prisma = require('../db/client');
const { authenticate } = require('../middleware/auth');

// GET /api/v1/schedules
router.get('/', authenticate, async (req, res) => {
  try {
    const { vessel_id, status } = req.query;
    const where = {};
    if (vessel_id) where.vessel_id = vessel_id;
    if (status)    where.status    = status;

    const schedules = await prisma.maintenanceSchedule.findMany({
      where,
      orderBy: { scheduled_date: 'asc' },
      include: { vessel: { select: { name: true } } },
    });

    const data = schedules.map(s => ({
      ...s,
      vessel_name: s.vessel?.name,
      vessel: undefined,
    }));

    res.json({ status: 'success', data });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/v1/schedules
router.post('/', authenticate, async (req, res) => {
  try {
    const {
      vessel_id, priority = 'normal', scheduled_date,
      time_slot, estimated_duration = '4 hours',
      port_location, assigned_crew = [], notes,
    } = req.body;

    if (!vessel_id || !scheduled_date || !time_slot) {
      return res.status(400).json({ status: 'error', message: 'vessel_id, scheduled_date and time_slot required' });
    }

    const schedule = await prisma.maintenanceSchedule.create({
      data: {
        vessel_id, priority,
        scheduled_date:     new Date(scheduled_date),
        time_slot, estimated_duration,
        port_location:      port_location || null,
        assigned_crew:      assigned_crew,
        notes:              notes || null,
        created_by:         req.user.name,
      },
    });

    res.status(201).json({ status: 'success', data: schedule });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// PATCH /api/v1/schedules/:id
router.patch('/:id', authenticate, async (req, res) => {
  try {
    const allowed = ['priority','scheduled_date','time_slot','estimated_duration','port_location','assigned_crew','notes','status'];
    const data = {};
    allowed.forEach(k => { if (req.body[k] !== undefined) data[k] = req.body[k]; });
    if (data.scheduled_date) data.scheduled_date = new Date(data.scheduled_date);

    const schedule = await prisma.maintenanceSchedule.update({
      where: { schedule_id: req.params.id },
      data,
    });
    res.json({ status: 'success', data: schedule });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// DELETE /api/v1/schedules/:id
router.delete('/:id', authenticate, async (req, res) => {
  try {
    await prisma.maintenanceSchedule.update({
      where: { schedule_id: req.params.id },
      data:  { status: 'cancelled' },
    });
    res.json({ status: 'success', message: 'Schedule cancelled' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// GET /api/v1/schedules/crew — available crew
router.get('/crew', authenticate, async (req, res) => {
  try {
    const crew = await prisma.crewMember.findMany({ orderBy: { name: 'asc' } });
    res.json({ status: 'success', data: crew });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

module.exports = router;
