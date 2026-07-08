// ViscQ.ai API — Server Entry Point
// Phase 3: Node.js + Express + Prisma
// ─────────────────────────────────────────────────────────────
require('dotenv').config();
const express  = require('express');
const cors     = require('cors');
const path     = require('path');
const fs       = require('fs');
const logger   = require('./utils/logger');

const app = express();

// ── MIDDLEWARE ────────────────────────────────────────────────
app.use(cors({
  origin:      process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logger
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`);
  next();
});

// Ensure upload directory exists
const uploadDir = process.env.UPLOAD_DIR || './uploads';
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

// ── ROUTES ────────────────────────────────────────────────────
app.use('/api/v1/auth',      require('./routes/auth'));
app.use('/api/v1/vessels',   require('./routes/vessels'));
app.use('/api/v1/readings',  require('./routes/readings'));
app.use('/api/v1/alerts',    require('./routes/alerts'));
app.use('/api/v1/schedules', require('./routes/schedules'));
app.use('/api/v1/scenarios', require('./routes/scenarios'));
app.use('/api/v1/models',    require('./routes/models'));
app.use('/api/v1/uploads',   require('./routes/uploads'));
app.use('/api/v1/users',     require('./routes/users'));
app.use('/api/v1/dashboard', require('./routes/dashboard'));

// ── HEALTH CHECK ──────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({
    status:    'ok',
    version:   '1.0.0',
    timestamp: new Date().toISOString(),
    env:       process.env.NODE_ENV,
  });
});

// ── 404 ───────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ status: 'error', message: `Route ${req.path} not found` });
});

// ── GLOBAL ERROR HANDLER ──────────────────────────────────────
app.use((err, req, res, next) => {
  logger.error(`Unhandled error: ${err.message}`, { stack: err.stack });
  res.status(err.status || 500).json({
    status:  'error',
    message: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
  });
});

// ── START ─────────────────────────────────────────────────────
const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  logger.info(`ViscQ.ai API running on port ${PORT} [${process.env.NODE_ENV}]`);
  logger.info(`Health: http://localhost:${PORT}/health`);
  logger.info(`API:    http://localhost:${PORT}/api/v1`);
});

module.exports = app;
