// ViscQ.ai — Continuous Learning Service
// Monitors verified reading buffer.
// When CL_TRIGGER_COUNT is reached → calls ML service to retrain.
const fetch  = require('node-fetch');
const prisma = require('../db/client');
const logger = require('../utils/logger');

const TRIGGER_COUNT = parseInt(process.env.CL_TRIGGER_COUNT) || 200;
const ML_URL        = process.env.ML_SERVICE_URL || 'http://localhost:8000';

// Called after every lab/SME-verified reading is stored
async function checkContinuousLearningTrigger() {
  const count = await prisma.verifiedReading.count({
    where: { used_in_retrain: false },
  });

  logger.info(`CL buffer: ${count}/${TRIGGER_COUNT} verified readings`);

  if (count >= TRIGGER_COUNT) {
    logger.info(`CL trigger reached (${count} readings) — initiating retrain`);
    await triggerRetrain('all', `cl_auto_${Date.now()}`);
  }
}

// Trigger a retrain job on the Python ML service
async function triggerRetrain(modelType, jobId) {
  try {
    const response = await fetch(`${ML_URL}/models/retrain`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ model_type: modelType, job_id: jobId }),
      signal:  AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      throw new Error(`ML service retrain endpoint returned ${response.status}`);
    }

    const result = await response.json();
    logger.info(`Retrain job ${jobId} queued on ML service: ${JSON.stringify(result)}`);

    // Mark buffered readings as used
    await prisma.verifiedReading.updateMany({
      where: { used_in_retrain: false },
      data:  { used_in_retrain: true },
    });

    logger.info(`CL buffer cleared — readings marked as used in retrain`);
    return result;

  } catch (err) {
    // ML service unreachable — log and continue, don't block the API
    logger.warn(`Could not trigger retrain on ML service: ${err.message}`);
    logger.warn(`Retrain will be attempted again when ML service is available`);
    return { status: 'deferred', reason: err.message };
  }
}

// Promote a newly trained model to active in the database
async function promoteModel(modelType, newVersion, metrics) {
  try {
    // Deactivate current active model
    await prisma.modelArtefact.updateMany({
      where: { model_type: modelType, active: true },
      data:  { active: false },
    });

    // Create new active model record
    await prisma.modelArtefact.create({
      data: {
        model_type:    modelType,
        version:       newVersion,
        active:        true,
        metrics:       metrics,
        file_path:     `./models/model_${modelType}_${newVersion}.pkl`,
        training_rows: metrics.training_rows || 0,
      },
    });

    logger.info(`Model promoted: ${modelType} → ${newVersion} (active)`);
    return { success: true, model_type: modelType, version: newVersion };
  } catch (err) {
    logger.error(`Failed to promote model ${modelType} ${newVersion}: ${err.message}`);
    throw err;
  }
}

module.exports = { checkContinuousLearningTrigger, triggerRetrain, promoteModel };
