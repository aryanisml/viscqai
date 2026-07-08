// ViscQ.ai — JWT Auth Middleware
const jwt    = require('jsonwebtoken');
const prisma = require('../db/client');

const authenticate = async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ status: 'error', message: 'No token provided' });
  }

  const token = header.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await prisma.user.findUnique({
      where: { user_id: decoded.user_id },
      select: { user_id: true, name: true, email: true, role: true, organisation: true, active: true },
    });
    if (!user || !user.active) {
      return res.status(401).json({ status: 'error', message: 'User not found or inactive' });
    }
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ status: 'error', message: 'Invalid or expired token' });
  }
};

// Role guard — use after authenticate
const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ status: 'error', message: 'Insufficient permissions' });
  }
  next();
};

module.exports = { authenticate, requireRole };
