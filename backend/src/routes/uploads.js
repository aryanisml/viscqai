// ViscQ.ai — Uploads Routes
const uplRouter  = require('express').Router();
const prisma     = require('../db/client');
const fs         = require('fs');
const path       = require('path');
const { authenticate } = require('../middleware/auth');

uplRouter.get('/', authenticate, async (req, res) => {
  try {
    const { vessel, type, search } = req.query;
    const where = {};
    if (vessel && vessel !== 'All vessels') where.vessel_scope = vessel;
    if (type)   where.file_type = type;
    if (search) where.filename  = { contains: search, mode: 'insensitive' };

    const files = await prisma.csvUpload.findMany({ where, orderBy: { uploaded_at: 'desc' } });
    res.json({ status: 'success', data: files });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

uplRouter.get('/:file_id/download', authenticate, async (req, res) => {
  try {
    const file = await prisma.csvUpload.findUnique({ where: { file_id: req.params.file_id } });
    if (!file) return res.status(404).json({ status: 'error', message: 'File not found' });
    const filePath = path.join(process.env.UPLOAD_DIR || './uploads', req.params.file_id);
    if (fs.existsSync(filePath)) {
      res.download(filePath, file.filename);
    } else {
      // File no longer on disk — return metadata only
      res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
      res.setHeader('Content-Type', 'text/csv');
      res.send(`filename,vessel_scope,uploaded_at\n${file.filename},${file.vessel_scope},${file.uploaded_at}`);
    }
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

uplRouter.delete('/:file_id', authenticate, async (req, res) => {
  try {
    const file = await prisma.csvUpload.delete({ where: { file_id: req.params.file_id } });
    const filePath = path.join(process.env.UPLOAD_DIR || './uploads', req.params.file_id);
    if (fs.existsSync(filePath)) fs.unlink(filePath, () => {});
    res.json({ status: 'success', message: 'File deleted' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

module.exports = uplRouter;
