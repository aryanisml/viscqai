#!/usr/bin/env node
/**
 * ViscQ.ai — Integration Test Script
 * ====================================
 * Validates the full stack is wired correctly after deployment.
 * Run after: docker compose up --build && docker compose exec api npm run setup
 *
 * Usage:
 *   node test/integration.js
 *   node test/integration.js --api http://your-api-url:4000
 *   node test/integration.js --ml  http://your-ml-url:8000
 */

const http  = require('http');
const https = require('https');

const API_URL = process.argv.includes('--api')
  ? process.argv[process.argv.indexOf('--api') + 1]
  : 'http://localhost:4000';

const ML_URL = process.argv.includes('--ml')
  ? process.argv[process.argv.indexOf('--ml') + 1]
  : 'http://localhost:8000';

// ── HELPERS ──────────────────────────────────────────────────
let passed = 0, failed = 0;

function pass(name) {
  console.log(`  ✓  ${name}`);
  passed++;
}

function fail(name, reason) {
  console.log(`  ✗  ${name}: ${reason}`);
  failed++;
}

async function request(url, options = {}) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('https') ? https : http;
    const req = lib.request(url, { timeout: 8000, ...options }, (res) => {
      let body = '';
      res.on('data', d => body += d);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(body) }); }
        catch { resolve({ status: res.statusCode, body }); }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => reject(new Error('Request timed out')));
    if (options.body) req.write(options.body);
    req.end();
  });
}

async function get(url)          { return request(url); }
async function post(url, data)   {
  return request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(global.authHeader || {}) },
    body: JSON.stringify(data),
  });
}

// ── TEST SUITE ────────────────────────────────────────────────
async function runTests() {
  console.log('\nViscQ.ai Integration Tests');
  console.log('═'.repeat(50));
  console.log(`  API: ${API_URL}`);
  console.log(`  ML:  ${ML_URL}`);
  console.log('═'.repeat(50));

  // ── 1. Health checks ─────────────────────────────────────────
  console.log('\n[1] Health checks');
  try {
    const r = await get(`${API_URL}/health`);
    r.status === 200 && r.body.status === 'ok'
      ? pass('API health check')
      : fail('API health check', `status=${r.status}`);
  } catch (e) { fail('API health check', e.message); }

  try {
    const r = await get(`${ML_URL}/health`);
    r.status === 200 && r.body.status === 'ok'
      ? pass(`ML health check (mode: ${r.body.mode})`)
      : fail('ML health check', `status=${r.status}`);
  } catch (e) { fail('ML health check', e.message); }

  // ── 2. Auth ───────────────────────────────────────────────────
  console.log('\n[2] Authentication');
  let token = null;
  try {
    const r = await post(`${API_URL}/api/v1/auth/login`, {
      email: 'vijay.r@globallogic.com',
      password: 'demo1234',
    });
    if (r.status === 200 && r.body.data?.token) {
      token = r.body.data.token;
      global.authHeader = { Authorization: `Bearer ${token}` };
      pass(`Login — user: ${r.body.data.user?.name}`);
    } else {
      fail('Login', `status=${r.status} — run: docker compose exec api npm run setup`);
    }
  } catch (e) { fail('Login', e.message); }

  if (!token) {
    console.log('\n  ⚠  Auth failed — skipping authenticated tests');
    console.log('     Make sure you ran: docker compose exec api npm run setup\n');
    summary(); return;
  }

  // ── 3. Vessels ────────────────────────────────────────────────
  console.log('\n[3] Vessels');
  try {
    const r = await get(`${API_URL}/api/v1/vessels`);
    if (r.status === 200 && Array.isArray(r.body.data)) {
      const count = r.body.data.length;
      count >= 5 ? pass(`GET /vessels — ${count} vessels`) : fail('GET /vessels', `only ${count} vessels (expected 5)`);
      const ids = r.body.data.map(v => v.vessel_id);
      ['VSL-001','VSL-002','VSL-003'].every(id => ids.includes(id))
        ? pass('All expected vessel IDs present')
        : fail('Missing vessel IDs', ids.join(', '));
    } else fail('GET /vessels', `status=${r.status}`);
  } catch (e) { fail('GET /vessels', e.message); }

  // ── 4. Sensor readings ────────────────────────────────────────
  console.log('\n[4] Sensor readings');
  try {
    const r = await get(`${API_URL}/api/v1/readings?limit=10`);
    r.status === 200 && Array.isArray(r.body.data)
      ? pass(`GET /readings — ${r.body.data.length} rows returned`)
      : fail('GET /readings', `status=${r.status}`);
  } catch (e) { fail('GET /readings', e.message); }

  // POST a manual reading
  try {
    const r = await post(`${API_URL}/api/v1/readings`, {
      vessel_id: 'VSL-001',
      viscosity_cst: 85.5,
      temperature_c: 82.0,
      tan: 2.2,
      fe_ppm: 35,
      cu_ppm: 9,
      water_pct: 0.08,
      base_number: 26.0,
      engine_hours: 1800,
      scenario_tag: 'watch',
      reading_source: 'sensor',
    });
    r.status === 201 && r.body.data?.reading_id
      ? pass(`POST /readings — reading_id: ${r.body.data.reading_id.slice(0, 8)}...`)
      : fail('POST /readings', `status=${r.status}`);
  } catch (e) { fail('POST /readings', e.message); }

  // POST a lab reading (continuous learning)
  try {
    const r = await post(`${API_URL}/api/v1/readings`, {
      vessel_id: 'VSL-002',
      viscosity_cst: 84.1,
      temperature_c: 78.2,
      tan: 2.1,
      fe_ppm: 28,
      engine_hours: 3204,
      reading_source: 'lab',
      lab_reading: true,
      sme_verified: true,
    });
    r.status === 201 && r.body.data?.cl_status === 'buffered'
      ? pass(`POST /readings (lab) — CL buffered: ${r.body.data.cl_status}`)
      : fail('POST /readings (lab)', `status=${r.status} cl_status=${r.body.data?.cl_status}`);
  } catch (e) { fail('POST /readings (lab)', e.message); }

  // ── 5. Alerts ─────────────────────────────────────────────────
  console.log('\n[5] Alerts');
  try {
    const r = await get(`${API_URL}/api/v1/alerts`);
    if (r.status === 200 && Array.isArray(r.body.data)) {
      pass(`GET /alerts — ${r.body.data.length} alerts`);
      const severities = [...new Set(r.body.data.map(a => a.severity))];
      pass(`Alert severities present: ${severities.join(', ')}`);
    } else fail('GET /alerts', `status=${r.status}`);
  } catch (e) { fail('GET /alerts', e.message); }

  // ── 6. Scenarios ──────────────────────────────────────────────
  console.log('\n[6] Demo scenarios');
  try {
    const r = await get(`${API_URL}/api/v1/scenarios/active`);
    r.status === 200 && r.body.data?.active_scenario
      ? pass(`GET /scenarios/active — ${r.body.data.active_scenario}`)
      : fail('GET /scenarios/active', `status=${r.status}`);
  } catch (e) { fail('GET /scenarios/active', e.message); }

  try {
    const r = await post(`${API_URL}/api/v1/scenarios/apply`, { scenario: 'b', speed: 1 });
    r.status === 200 && r.body.data?.active_scenario === 'b'
      ? pass('POST /scenarios/apply — Flow B applied')
      : fail('POST /scenarios/apply', `status=${r.status}`);
  } catch (e) { fail('POST /scenarios/apply', e.message); }

  // Reset to A
  await post(`${API_URL}/api/v1/scenarios/reset`, {});

  // ── 7. Dashboard stats ────────────────────────────────────────
  console.log('\n[7] Dashboard');
  try {
    const r = await get(`${API_URL}/api/v1/dashboard/stats`);
    if (r.status === 200 && r.body.data) {
      pass(`GET /dashboard/stats — health: ${r.body.data.avg_health_score}`);
      pass(`Cost avoidance: $${(r.body.data.cost_avoidance || 0).toLocaleString()}`);
    } else fail('GET /dashboard/stats', `status=${r.status}`);
  } catch (e) { fail('GET /dashboard/stats', e.message); }

  // ── 8. ML service inference ───────────────────────────────────
  console.log('\n[8] ML inference');
  try {
    const r = await post(`${ML_URL}/predict/full`, {
      vessel_id: 'VSL-001',
      features: {
        viscosity_cst: 98.2, temperature_c: 94.1, tan: 3.8,
        fe_ppm: 62, cu_ppm: 14, water_pct: 0.006, base_number: 16.2,
        engine_hours: 4821, service_life_frac: 0.91,
      },
      history: [],
    });
    if (r.status === 200 && r.body.health_status) {
      pass(`POST /predict/full — status: ${r.body.health_status} (${r.body.source})`);
      pass(`SHAP values: ${r.body.shap_values?.length || 0} features`);
      const days = r.body.days_to_replacement;
      pass(`Days to replacement: ${days !== null ? days : 'N/A'}`);
    } else fail('POST /predict/full', `status=${r.status}`);
  } catch (e) { fail('POST /predict/full', e.message); }

  // ── 9. Models ─────────────────────────────────────────────────
  console.log('\n[9] Models');
  try {
    const r = await get(`${API_URL}/api/v1/models`);
    if (r.status === 200 && Array.isArray(r.body.data)) {
      const active = r.body.data.filter(m => m.active);
      pass(`GET /models — ${r.body.data.length} models, ${active.length} active`);
    } else fail('GET /models', `status=${r.status}`);
  } catch (e) { fail('GET /models', e.message); }

  try {
    const r = await get(`${API_URL}/api/v1/models/continuous-learning`);
    if (r.status === 200) {
      const { verified_count, trigger_at, progress_pct } = r.body.data;
      pass(`CL status — ${verified_count}/${trigger_at} readings (${progress_pct}%)`);
    } else fail('GET /models/continuous-learning', `status=${r.status}`);
  } catch (e) { fail('GET /models/continuous-learning', e.message); }

  // ── 10. Historical data ───────────────────────────────────────
  console.log('\n[10] Historical data');
  try {
    const r = await get(`${API_URL}/api/v1/readings/history?view=day&date=2026-04-14`);
    r.status === 200 && r.body.data?.stats
      ? pass(`GET /readings/history (day) — ${r.body.data.stats.total_readings} readings`)
      : fail('GET /readings/history', `status=${r.status}`);
  } catch (e) { fail('GET /readings/history', e.message); }

  summary();
}

function summary() {
  const total = passed + failed;
  console.log('\n' + '═'.repeat(50));
  console.log(`Results: ${passed}/${total} passed`);
  if (failed === 0) {
    console.log('All tests passed ✓  — ViscQ.ai stack is fully operational\n');
  } else {
    console.log(`${failed} test(s) failed ✗`);
    console.log('Check docker compose logs for details\n');
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Test runner error:', err.message);
  process.exit(1);
});
