// ViscQ.ai — Sensor Readings Routes
// Handles: single ingestion, bulk CSV, historical queries
// Continuous learning: lab readings trigger the CL pipeline
const router  = require('express').Router();
const multer  = require('multer');
const csv     = require('csv-parser');
const fs      = require('fs');
const path    = require('path');
const { v4: uuidv4 } = require('uuid');
const prisma  = require('../db/client');
const { authenticate } = require('../middleware/auth');
const logger  = require('../utils/logger');
const { runInference } = require('../services/mlService');
const { checkContinuousLearningTrigger } = require('../services/continuousLearning');

const upload = multer({
  dest: process.env.UPLOAD_DIR || './uploads',
  limits: { fileSize: (parseInt(process.env.MAX_FILE_SIZE_MB) || 50) * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) cb(null, true);
    else cb(new Error('Only CSV files allowed'));
  },
});

// GET /api/v1/readings
// Query params: vessel_id, from, to, status, limit, page
router.get('/', authenticate, async (req, res) => {
  try {
    const { vessel_id, from, to, status, limit = 50, page = 1 } = req.query;
    const where = {};
    if (vessel_id) where.vessel_id   = vessel_id;
    if (status)    where.health_status = status.toLowerCase();
    if (from || to) {
      where.recorded_at = {};
      if (from) where.recorded_at.gte = new Date(from);
      if (to)   where.recorded_at.lte = new Date(to);
    }

    const [readings, total] = await Promise.all([
      prisma.sensorReading.findMany({
        where,
        orderBy: { recorded_at: 'desc' },
        take:    parseInt(limit),
        skip:    (parseInt(page) - 1) * parseInt(limit),
        include: { vessel: { select: { name: true, vessel_type: true } } },
      }),
      prisma.sensorReading.count({ where }),
    ]);

    // Flatten vessel name into row
    const data = readings.map(r => ({
      ...r,
      vessel_name: r.vessel?.name,
      vessel_type: r.vessel?.vessel_type,
      vessel: undefined,
    }));

    res.json({ status: 'success', data, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/v1/readings — single reading ingestion
router.post('/', authenticate, async (req, res) => {
  try {
    const {
      vessel_id, recorded_at, reading_source = 'sensor',
      viscosity_cst, temperature_c, tan, fe_ppm, cu_ppm,
      water_pct, base_number, engine_hours = 0,
      scenario_tag = 'normal', sme_verified = false, lab_reading = false,
    } = req.body;

    if (!vessel_id) {
      return res.status(400).json({ status: 'error', message: 'vessel_id is required' });
    }

    const reading = await prisma.sensorReading.create({
      data: {
        vessel_id, reading_source,
        recorded_at:    recorded_at ? new Date(recorded_at) : new Date(),
        viscosity_cst:  viscosity_cst  ? parseFloat(viscosity_cst)  : null,
        temperature_c:  temperature_c  ? parseFloat(temperature_c)  : null,
        tan:            tan            ? parseFloat(tan)            : null,
        fe_ppm:         fe_ppm         ? parseFloat(fe_ppm)         : null,
        cu_ppm:         cu_ppm         ? parseFloat(cu_ppm)         : null,
        water_pct:      water_pct      ? parseFloat(water_pct)      : null,
        base_number:    base_number    ? parseFloat(base_number)    : null,
        engine_hours:   parseFloat(engine_hours),
        scenario_tag, sme_verified, lab_reading,
      },
    });

    // Async: run ML inference (non-blocking)
    runInference(reading).catch(err => logger.warn(`Inference failed for ${reading.reading_id}: ${err.message}`));

    // Continuous learning: if lab/SME-verified reading, buffer it
    if (lab_reading || sme_verified) {
      await prisma.verifiedReading.create({
        data: {
          vessel_id,
          reading_data: reading,
          verified_by:  req.user.name,
        },
      });
      // Check if trigger threshold reached
      checkContinuousLearningTrigger().catch(err => logger.warn(`CL check failed: ${err.message}`));
      logger.info(`Verified reading buffered for CL pipeline (vessel: ${vessel_id})`);
    }

    res.status(201).json({
      status: 'success',
      data: {
        reading_id: reading.reading_id,
        cl_status:  (lab_reading || sme_verified) ? 'buffered' : 'not_applicable',
      },
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/v1/readings/bulk — CSV file upload
router.post('/bulk', authenticate, upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ status: 'error', message: 'No CSV file provided' });
  }

  const jobId   = uuidv4();
  const filePath = req.file.path;

  // Register file in uploads table
  await prisma.csvUpload.create({
    data: {
      file_id:      jobId,
      filename:     req.file.originalname,
      vessel_scope: req.body.vessel_scope || 'All vessels',
      file_type:    req.body.file_type   || 'manual_upload',
      size_bytes:   req.file.size,
      uploaded_by:  req.user.name,
      tags:         req.body.tags ? JSON.parse(req.body.tags) : ['Manual upload'],
    },
  });

  // Async processing (non-blocking)
  processBulkCsv(filePath, jobId, req.user.name)
    .catch(err => logger.error(`Bulk CSV processing failed for job ${jobId}: ${err.message}`));

  res.status(202).json({
    status: 'success',
    data: { job_id: jobId, status: 'queued', filename: req.file.originalname },
  });
});

async function processBulkCsv(filePath, jobId, uploadedBy) {
  const rows = [];
  await new Promise((resolve, reject) => {
    fs.createReadStream(filePath)
      .pipe(csv())
      .on('data', row => rows.push(row))
      .on('end', resolve)
      .on('error', reject);
  });

  logger.info(`Processing ${rows.length} rows from bulk CSV job ${jobId}`);

  const batchSize = 100;
  let processed = 0;
  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize).map(row => ({
      vessel_id:      row.vessel_id,
      recorded_at:    new Date(row.recorded_at || row.timestamp || Date.now()),
      reading_source: row.reading_source || 'csv_upload',
      viscosity_cst:  row.viscosity_cst  ? parseFloat(row.viscosity_cst)  : null,
      temperature_c:  row.temperature_c  ? parseFloat(row.temperature_c)  : null,
      tan:            row.tan            ? parseFloat(row.tan)            : null,
      fe_ppm:         row.fe_ppm         ? parseFloat(row.fe_ppm)         : null,
      cu_ppm:         row.cu_ppm         ? parseFloat(row.cu_ppm)         : null,
      water_pct:      row.water_pct      ? parseFloat(row.water_pct)      : null,
      base_number:    row.base_number    ? parseFloat(row.base_number)    : null,
      engine_hours:   row.engine_hours   ? parseFloat(row.engine_hours)   : 0,
      scenario_tag:   row.scenario_tag   || 'normal',
      health_status:  row.health_status  || 'unknown',
    })).filter(r => r.vessel_id);

    await prisma.sensorReading.createMany({ data: batch, skipDuplicates: true });
    processed += batch.length;
  }

  // Update row count on CSV upload record
  await prisma.csvUpload.update({
    where: { file_id: jobId },
    data:  { row_count: processed },
  });

  // Clean up temp file
  fs.unlink(filePath, () => {});
  logger.info(`Bulk CSV job ${jobId} complete: ${processed} rows ingested`);
}

// GET /api/v1/readings/history
// Query params: vessel_id, view (day|month|year), date
router.get('/history', authenticate, async (req, res) => {
  try {
    const { vessel_id, view = 'day', date } = req.query;
    if (!date) return res.status(400).json({ status: 'error', message: 'date parameter required' });

    const d = new Date(date);
    let from, to;

    if (view === 'day') {
      from = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      to   = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    } else if (view === 'month') {
      from = new Date(d.getFullYear(), d.getMonth(), 1);
      to   = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    } else {
      from = new Date(d.getFullYear(), 0, 1);
      to   = new Date(d.getFullYear() + 1, 0, 1);
    }

    const where = {
      recorded_at: { gte: from, lt: to },
      sensor_gap:  false,
    };
    if (vessel_id) where.vessel_id = vessel_id;

    const readings = await prisma.sensorReading.findMany({
      where,
      orderBy: { recorded_at: 'asc' },
      include: { vessel: { select: { name: true } } },
    });

    const data = readings.map(r => ({ ...r, vessel_name: r.vessel?.name, vessel: undefined }));

    // Aggregate stats
    const vals = data.filter(r => r.viscosity_cst !== null);
    const stats = {
      total_readings: data.length,
      vessel_count:   new Set(data.map(r => r.vessel_id)).size,
      avg_viscosity:  vals.length ? +(vals.reduce((a, r) => a + r.viscosity_cst, 0) / vals.length).toFixed(2) : 0,
      avg_tan:        vals.length ? +(vals.reduce((a, r) => a + (r.tan || 0),    0) / vals.length).toFixed(3) : 0,
      replace_count:  data.filter(r => r.health_status === 'replace').length,
      watch_count:    data.filter(r => r.health_status === 'watch').length,
      healthy_count:  data.filter(r => r.health_status === 'healthy').length,
      replace_pct:    data.length ? Math.round(data.filter(r => r.health_status === 'replace').length / data.length * 100) : 0,
      watch_pct:      data.length ? Math.round(data.filter(r => r.health_status === 'watch').length   / data.length * 100) : 0,
      healthy_pct:    data.length ? Math.round(data.filter(r => r.health_status === 'healthy').length / data.length * 100) : 0,
    };

    res.json({ status: 'success', data: { readings: data, stats } });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

module.exports = router;
