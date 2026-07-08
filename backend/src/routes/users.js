// ViscQ.ai — Users Routes
const router = require('express').Router();
const prisma = require('../db/client');
const { authenticate, requireRole } = require('../middleware/auth');

// PATCH /api/v1/users/:user_id
router.patch('/:user_id', authenticate, async (req, res) => {
  try {
    // Users can only update themselves unless admin
    if (req.params.user_id !== req.user.user_id && req.user.role !== 'admin') {
      return res.status(403).json({ status: 'error', message: 'Forbidden' });
    }
    const allowed = ['name', 'organisation'];
    const data = {};
    allowed.forEach(k => { if (req.body[k]) data[k] = req.body[k]; });

    const user = await prisma.user.update({
      where:  { user_id: req.params.user_id },
      data,
      select: { user_id: true, name: true, email: true, role: true, organisation: true },
    });
    res.json({ status: 'success', data: user });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

module.exports = router;
