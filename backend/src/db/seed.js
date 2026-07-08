// ViscQ.ai — Database Seed Script
// Run: node src/db/seed.js
// Seeds: vessels, crew, default admin user, model artefacts, active scenario
// ─────────────────────────────────────────────────────────────
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function main() {
  console.log('Seeding ViscQ.ai database...');

  // ── VESSELS ─────────────────────────────────────────────────
  const vessels = [
    { vessel_id: 'VSL-001', name: 'MV Horizon Star',      vessel_type: 'Bulk carrier',     engine_model: 'MAN B&W 6G60ME-C9',    dwt: 85000 },
    { vessel_id: 'VSL-002', name: 'MV Pacific Endurance',  vessel_type: 'Container vessel',  engine_model: 'Wärtsilä 6RT-flex50',  dwt: 45000 },
    { vessel_id: 'VSL-003', name: 'MV Southern Cross',     vessel_type: 'Chemical tanker',   engine_model: 'MAN B&W 5S60MC',       dwt: 60000 },
    { vessel_id: 'VSL-004', name: 'MV Atlantic Pioneer',   vessel_type: 'General cargo',     engine_model: 'Mitsubishi 6UEC52LS',  dwt: 28000 },
    { vessel_id: 'VSL-005', name: 'MV Meridian Spirit',    vessel_type: 'Ro-Ro vessel',      engine_model: 'Wärtsilä 8L32',        dwt: 32000 },
  ];

  for (const v of vessels) {
    await prisma.vessel.upsert({
      where:  { vessel_id: v.vessel_id },
      update: v,
      create: v,
    });
    console.log(`  Vessel: ${v.vessel_id} ${v.name}`);
  }

  // ── CREW ─────────────────────────────────────────────────────
  const crew = [
    { name: 'Rajan Subramaniam', role: 'Chief Engineer',    available: true,  vessel_id: 'VSL-001' },
    { name: 'Mohammed Tahir',    role: '2nd Engineer',       available: true,  vessel_id: 'VSL-001' },
    { name: 'Priya Krishnan',    role: 'Engine Room Team A', available: false, vessel_id: 'VSL-001', availability_note: 'On leave Apr 18' },
    { name: 'Anton Lebediev',    role: 'Engine Room Team B', available: true,  vessel_id: 'VSL-001' },
    { name: 'James Okafor',      role: 'Chief Engineer',    available: true,  vessel_id: 'VSL-002' },
    { name: 'Chen Wei',          role: '2nd Engineer',       available: true,  vessel_id: 'VSL-003' },
  ];

  for (const c of crew) {
    await prisma.crewMember.create({ data: c });
    console.log(`  Crew: ${c.name} (${c.role})`);
  }

  // ── ADMIN USER ────────────────────────────────────────────────
  const passwordHash = await bcrypt.hash('demo1234', 12);
  await prisma.user.upsert({
    where:  { email: 'vijay.r@globallogic.com' },
    update: {},
    create: {
      name:          'Vijay R.',
      email:         'vijay.r@globallogic.com',
      password_hash: passwordHash,
      role:          'admin',
      organisation:  'GlobalLogic',
    },
  });
  console.log('  User: vijay.r@globallogic.com (admin)');

  // ── MODEL ARTEFACTS ──────────────────────────────────────────
  const models = [
    {
      model_type: 'classifier',
      version:    'v1',
      file_path:  './models/model_classifier_v1.pkl',
      active:     true,
      training_rows: 7175,
      metrics: { f1_score: 0.924, precision: 0.978, recall: 0.875, accuracy: 0.924 },
      feature_importances: { viscosity_cst: 0.840, tan: 0.036, visc_temp_x: 0.021, fe_ppm: 0.011 },
    },
    {
      model_type: 'regressor',
      version:    'v1',
      file_path:  './models/model_regressor_v1.pkl',
      active:     true,
      training_rows: 7175,
      metrics: { mae_days: 3.86, rmse_days: 5.43, r2: 0.974 },
      feature_importances: { visc_temp_x: 0.830, viscosity_cst: 0.085, tan: 0.028 },
    },
    {
      model_type: 'anomaly',
      version:    'v1',
      file_path:  './models/model_anomaly_v1.pkl',
      active:     true,
      training_rows: 2800,
      metrics: { catch_rate: 0.948, false_suppression_rate: 0.036, contamination: 0.05 },
      feature_importances: {},
    },
  ];

  for (const m of models) {
    await prisma.modelArtefact.upsert({
      where:  { model_type_version: { model_type: m.model_type, version: m.version } },
      update: m,
      create: m,
    });
    console.log(`  Model: ${m.model_type} ${m.version} (active)`);
  }

  // ── DEFAULT SCENARIO SESSION ──────────────────────────────────
  await prisma.scenarioSession.create({
    data: {
      active_scenario: 'a',
      replay_speed:    1.0,
      applied_by:      'system',
    },
  });
  console.log('  Scenario: Flow A active');

  // ── DEMO ALERTS (Flow A state) ────────────────────────────────
  await prisma.alert.createMany({
    data: [
      {
        vessel_id:    'VSL-001',
        severity:     'urgent',
        status:       'active',
        title:        'Urgent — oil replacement required · MV Horizon Star (VSL-001)',
        description:  'Viscosity (98 cSt), TAN (3.8), and iron particle count (62 ppm) have all breached critical thresholds. Model predicts oil failure within 7 days with 94% confidence.',
        triggered_by: ['viscosity_cst', 'tan', 'fe_ppm'],
        confidence:   0.94,
        shap_values:  [
          { feature: 'viscosity_cst', label: 'Viscosity',        value: 0.88 },
          { feature: 'tan',           label: 'Total acid number', value: 0.72 },
          { feature: 'fe_ppm',        label: 'Fe particles',      value: 0.61 },
          { feature: 'engine_hours',  label: 'Engine hours',      value: 0.44 },
          { feature: 'temperature_c', label: 'Temperature',       value: 0.29 },
        ],
      },
      {
        vessel_id:    'VSL-002',
        severity:     'watch',
        status:       'active',
        title:        'Watch — gradual degradation detected · MV Pacific Endurance (VSL-002)',
        description:  'Viscosity trending upward at 1.2 cSt/day over 14 days. TAN approaching watch threshold.',
        triggered_by: ['viscosity_cst', 'tan'],
        confidence:   0.71,
        shap_values:  [
          { feature: 'viscosity_cst', label: 'Viscosity trend', value: 0.65 },
          { feature: 'engine_hours',  label: 'Engine hours',    value: 0.50 },
          { feature: 'tan',           label: 'TAN',             value: 0.38 },
        ],
      },
      {
        vessel_id:         'VSL-002',
        severity:          'suppressed',
        status:            'suppressed',
        title:             'False alarm suppressed — MV Pacific Endurance (VSL-002)',
        description:       'Viscosity spiked to 96 cSt but cross-parameter check showed temperature and TAN stable. Auto-suppressed.',
        triggered_by:      ['viscosity_cst'],
        confidence:        0.89,
        anomaly_confidence: 0.89,
        suppressed_reason: 'Single-parameter anomaly — cross-parameter signals stable',
        shap_values:       [],
      },
    ],
  });
  console.log('  Alerts: 3 demo alerts seeded');

  // ── DEMO SENSOR READINGS (latest per vessel) ──────────────────
  const now = new Date();
  await prisma.sensorReading.createMany({
    data: [
      {
        vessel_id: 'VSL-001', recorded_at: new Date(now - 1000*60*30),
        viscosity_cst: 98.2, temperature_c: 94.1, tan: 3.8, fe_ppm: 62,
        cu_ppm: 14, water_pct: 0.006, base_number: 16.2, engine_hours: 4821,
        scenario_tag: 'degrading', health_status: 'replace',
        days_to_replacement: 7, replacement_within_14d: true,
        service_life_frac: 0.91,
      },
      {
        vessel_id: 'VSL-002', recorded_at: new Date(now - 1000*60*25),
        viscosity_cst: 84.1, temperature_c: 78.2, tan: 2.1, fe_ppm: 28,
        cu_ppm: 8, water_pct: 0.002, base_number: 28.4, engine_hours: 3204,
        scenario_tag: 'watch', health_status: 'watch',
        days_to_replacement: 21, replacement_within_14d: false,
        service_life_frac: 0.62,
      },
      {
        vessel_id: 'VSL-003', recorded_at: new Date(now - 1000*60*20),
        viscosity_cst: 72.3, temperature_c: 71.0, tan: 0.8, fe_ppm: 11,
        cu_ppm: 4, water_pct: 0.001, base_number: 37.1, engine_hours: 1640,
        scenario_tag: 'normal', health_status: 'healthy',
        days_to_replacement: 47, replacement_within_14d: false,
        service_life_frac: 0.37,
      },
      {
        vessel_id: 'VSL-004', recorded_at: new Date(now - 1000*60*15),
        viscosity_cst: 68.4, temperature_c: 69.5, tan: 0.6, fe_ppm: 8,
        cu_ppm: 3, water_pct: 0.001, base_number: 39.2, engine_hours: 980,
        scenario_tag: 'normal', health_status: 'healthy',
        days_to_replacement: 62, replacement_within_14d: false,
        service_life_frac: 0.21,
      },
      {
        vessel_id: 'VSL-005', recorded_at: new Date(now - 1000*60*10),
        viscosity_cst: 65.1, temperature_c: 68.2, tan: 0.5, fe_ppm: 6,
        cu_ppm: 2, water_pct: 0.001, base_number: 41.0, engine_hours: 720,
        scenario_tag: 'normal', health_status: 'healthy',
        days_to_replacement: 71, replacement_within_14d: false,
        service_life_frac: 0.16,
      },
    ],
  });
  console.log('  Readings: 5 latest readings seeded');

  console.log('\nSeed complete. ViscQ.ai database ready.');
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
