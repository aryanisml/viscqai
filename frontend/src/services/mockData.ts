// ─────────────────────────────────────────────────────────────
// ViscQ.ai — Mock Data
// Mirrors exactly the HTML prototype data.
// Swap REACT_APP_USE_MOCK=false to use real API.
// ─────────────────────────────────────────────────────────────

import {
  User, VesselSummary, SensorReading, Alert, MaintenanceSchedule,
  CrewMember, ScenarioState, ModelArtefact, CsvFile,
  HistoricalStats, DashboardStats, ContinuousLearningStatus
} from '../types';

export const SCENARIOS_DATA = {
  a: {
    id: 'a' as const,
    label: 'Flow A — gradual degradation',
    title: 'Gradual degradation',
    description: 'VSL-001 parameters degrade on a realistic curve. The model raises a Replace within 14 days alert at day 8. SHAP explanation shows viscosity and TAN as primary drivers.',
    narrative: 'Best for: opening demo walkthrough. Shows the full predictive maintenance loop.',
    color: '#1D9E75',
    pillClass: 'green',
    alertCount: 2,
    alertSub: '1 urgent · 1 watch',
    faCount: 1,
    faSub: 'Model correctly filtered',
    health: 68,
    healthSub: '↓ Down from 74',
  },
  b: {
    id: 'b' as const,
    label: 'Flow B — false alarm handled',
    title: 'False alarm handled',
    description: 'VSL-002 viscosity spikes sharply to 96 cSt. Anomaly model cross-checks all parameters — stable — and suppresses the alert as a sensor fault.',
    narrative: 'Best for: showcasing false alarm intelligence.',
    color: '#378ADD',
    pillClass: 'blue',
    alertCount: 0,
    alertSub: 'All alerts suppressed',
    faCount: 2,
    faSub: '2 false alarms caught',
    health: 74,
    healthSub: '↑ All vessels stable',
  },
  c: {
    id: 'c' as const,
    label: 'Flow C — late detection',
    title: 'Late detection (reactive)',
    description: 'All three vessels arrive in the dashboard already in advanced degradation. Multiple urgent alerts pre-active. Frames the before-AI reactive maintenance picture.',
    narrative: 'Best for: contrast before switching to Flow A.',
    color: '#E24B4A',
    pillClass: 'red',
    alertCount: 3,
    alertSub: '2 urgent · 1 watch',
    faCount: 0,
    faSub: 'No suppression this run',
    health: 41,
    healthSub: '↓ Critical — all vessels degraded',
  },
};

const user: User = {
  id: 'usr-001',
  name: 'Vijay R.',
  email: 'vijay.r@globallogic.com',
  role: 'admin',
  organisation: 'GlobalLogic',
};

const vessels_a: VesselSummary[] = [
  {
    vessel_id: 'VSL-001', vessel_name: 'MV Horizon Star', vessel_type: 'Bulk carrier',
    engine_model: 'MAN B&W 6G60ME-C9', health_status: 'replace', health_score: 28,
    days_to_replacement: 7, replacement_within_14d: true, active: true,
    shap_values: [
      { feature: 'viscosity_cst', label: 'Viscosity',       value: 0.88 },
      { feature: 'tan',           label: 'Total acid number',value: 0.72 },
      { feature: 'fe_ppm',        label: 'Fe particles',     value: 0.61 },
      { feature: 'engine_hours',  label: 'Engine hours',     value: 0.44 },
      { feature: 'temperature_c', label: 'Temperature',      value: 0.29 },
    ],
    latest_reading: {
      reading_id: 'r001', vessel_id: 'VSL-001', vessel_name: 'MV Horizon Star',
      vessel_type: 'Bulk carrier', engine_model: 'MAN B&W 6G60ME-C9',
      recorded_at: new Date().toISOString(), reading_source: 'sensor',
      viscosity_cst: 98.2, temperature_c: 94.1, tan: 3.8, fe_ppm: 62,
      cu_ppm: 14, water_pct: 0.06, base_number: 16.2, engine_hours: 4821,
      service_life_frac: 0.91, sensor_gap: false, oil_change_event: false,
      false_alarm_flag: false, scenario_tag: 'degrading', health_status: 'replace',
      days_to_replacement: 7, replacement_within_14d: true,
      sme_verified: false, lab_reading: false,
    },
  },
  {
    vessel_id: 'VSL-002', vessel_name: 'MV Pacific Endurance', vessel_type: 'Container vessel',
    engine_model: 'Wärtsilä 6RT-flex50', health_status: 'watch', health_score: 61,
    days_to_replacement: 21, replacement_within_14d: false, active: true,
    shap_values: [
      { feature: 'viscosity_cst', label: 'Viscosity trend', value: 0.65 },
      { feature: 'engine_hours',  label: 'Engine hours',    value: 0.50 },
      { feature: 'tan',           label: 'TAN',             value: 0.38 },
      { feature: 'fe_ppm',        label: 'Fe particles',    value: 0.22 },
      { feature: 'temperature_c', label: 'Temperature',     value: 0.14 },
    ],
    latest_reading: {
      reading_id: 'r002', vessel_id: 'VSL-002', vessel_name: 'MV Pacific Endurance',
      vessel_type: 'Container vessel', engine_model: 'Wärtsilä 6RT-flex50',
      recorded_at: new Date().toISOString(), reading_source: 'sensor',
      viscosity_cst: 84.1, temperature_c: 78.2, tan: 2.1, fe_ppm: 28,
      cu_ppm: 8, water_pct: 0.02, base_number: 28.4, engine_hours: 3204,
      service_life_frac: 0.62, sensor_gap: false, oil_change_event: false,
      false_alarm_flag: false, scenario_tag: 'watch', health_status: 'watch',
      days_to_replacement: 21, replacement_within_14d: false,
      sme_verified: false, lab_reading: false,
    },
  },
  {
    vessel_id: 'VSL-003', vessel_name: 'MV Southern Cross', vessel_type: 'Chemical tanker',
    engine_model: 'MAN B&W 5S60MC', health_status: 'healthy', health_score: 87,
    days_to_replacement: 47, replacement_within_14d: false, active: true,
    shap_values: [
      { feature: 'engine_hours',  label: 'Engine hours', value: 0.30 },
      { feature: 'viscosity_cst', label: 'Viscosity',    value: 0.18 },
      { feature: 'temperature_c', label: 'Temperature',  value: 0.12 },
      { feature: 'tan',           label: 'TAN',          value: 0.08 },
      { feature: 'fe_ppm',        label: 'Fe particles', value: 0.05 },
    ],
    latest_reading: {
      reading_id: 'r003', vessel_id: 'VSL-003', vessel_name: 'MV Southern Cross',
      vessel_type: 'Chemical tanker', engine_model: 'MAN B&W 5S60MC',
      recorded_at: new Date().toISOString(), reading_source: 'sensor',
      viscosity_cst: 72.3, temperature_c: 71.0, tan: 0.8, fe_ppm: 11,
      cu_ppm: 4, water_pct: 0.01, base_number: 37.1, engine_hours: 1640,
      service_life_frac: 0.37, sensor_gap: false, oil_change_event: false,
      false_alarm_flag: false, scenario_tag: 'normal', health_status: 'healthy',
      days_to_replacement: 47, replacement_within_14d: false,
      sme_verified: false, lab_reading: false,
    },
  },
];

const readings: SensorReading[] = [
  { reading_id: 'r001a', vessel_id: 'VSL-001', vessel_name: 'MV Horizon Star', vessel_type: 'Bulk carrier', engine_model: 'MAN B&W 6G60ME-C9', recorded_at: '2026-04-14T09:42:00Z', reading_source: 'sensor', viscosity_cst: 98.2, temperature_c: 94.1, tan: 3.8, fe_ppm: 62, cu_ppm: 14, water_pct: 0.06, base_number: 16.2, engine_hours: 4821, sensor_gap: false, oil_change_event: false, false_alarm_flag: false, scenario_tag: 'degrading', health_status: 'replace', days_to_replacement: 7, replacement_within_14d: true, sme_verified: false, lab_reading: false },
  { reading_id: 'r001b', vessel_id: 'VSL-001', vessel_name: 'MV Horizon Star', vessel_type: 'Bulk carrier', engine_model: 'MAN B&W 6G60ME-C9', recorded_at: '2026-04-14T03:41:00Z', reading_source: 'sensor', viscosity_cst: 97.4, temperature_c: 93.6, tan: 3.6, fe_ppm: 59, cu_ppm: 13, water_pct: 0.06, base_number: 16.8, engine_hours: 4818, sensor_gap: false, oil_change_event: false, false_alarm_flag: false, scenario_tag: 'degrading', health_status: 'replace', days_to_replacement: 7.5, replacement_within_14d: true, sme_verified: false, lab_reading: false },
  { reading_id: 'r002a', vessel_id: 'VSL-002', vessel_name: 'MV Pacific Endurance', vessel_type: 'Container vessel', engine_model: 'Wärtsilä 6RT-flex50', recorded_at: '2026-04-14T09:44:00Z', reading_source: 'sensor', viscosity_cst: 84.1, temperature_c: 78.2, tan: 2.1, fe_ppm: 28, cu_ppm: 8, water_pct: 0.02, base_number: 28.4, engine_hours: 3204, sensor_gap: false, oil_change_event: false, false_alarm_flag: false, scenario_tag: 'watch', health_status: 'watch', days_to_replacement: 21, replacement_within_14d: false, sme_verified: false, lab_reading: false },
  { reading_id: 'r002b', vessel_id: 'VSL-002', vessel_name: 'MV Pacific Endurance', vessel_type: 'Container vessel', engine_model: 'Wärtsilä 6RT-flex50', recorded_at: '2026-04-11T13:10:00Z', reading_source: 'sensor', viscosity_cst: 96.0, temperature_c: 77.8, tan: 1.9, fe_ppm: 26, cu_ppm: 8, water_pct: 0.02, base_number: 29.1, engine_hours: 3132, sensor_gap: false, oil_change_event: false, false_alarm_flag: true, scenario_tag: 'false_alarm', health_status: 'watch', days_to_replacement: 21, replacement_within_14d: false, sme_verified: false, lab_reading: false },
  { reading_id: 'r003a', vessel_id: 'VSL-003', vessel_name: 'MV Southern Cross', vessel_type: 'Chemical tanker', engine_model: 'MAN B&W 5S60MC', recorded_at: '2026-04-14T09:40:00Z', reading_source: 'sensor', viscosity_cst: 72.3, temperature_c: 71.0, tan: 0.8, fe_ppm: 11, cu_ppm: 4, water_pct: 0.01, base_number: 37.1, engine_hours: 1640, sensor_gap: false, oil_change_event: false, false_alarm_flag: false, scenario_tag: 'normal', health_status: 'healthy', days_to_replacement: 47, replacement_within_14d: false, sme_verified: false, lab_reading: false },
];

const alerts: Alert[] = [
  {
    alert_id: 'alt-001', vessel_id: 'VSL-001', vessel_name: 'MV Horizon Star',
    severity: 'urgent', status: 'active',
    title: 'Urgent — oil replacement required · MV Horizon Star (VSL-001)',
    description: 'Viscosity (98 cSt), TAN (3.8), and iron particle count (62 ppm) have all breached critical thresholds. Model predicts oil failure within 7 days with 94% confidence.',
    triggered_by: ['viscosity_cst', 'tan', 'fe_ppm'],
    confidence: 0.94, raised_at: new Date(Date.now() - 2 * 3600000).toISOString(),
    shap_values: vessels_a[0].shap_values, trend_data: readings.slice(0, 2),
  },
  {
    alert_id: 'alt-002', vessel_id: 'VSL-002', vessel_name: 'MV Pacific Endurance',
    severity: 'watch', status: 'active',
    title: 'Watch — gradual degradation detected · MV Pacific Endurance (VSL-002)',
    description: 'Viscosity trending upward at 1.2 cSt/day over 14 days. TAN approaching watch threshold.',
    triggered_by: ['viscosity_cst', 'tan'],
    confidence: 0.71, raised_at: new Date(Date.now() - 18 * 3600000).toISOString(),
    shap_values: vessels_a[1].shap_values, trend_data: readings.slice(2, 4),
  },
  {
    alert_id: 'alt-003', vessel_id: 'VSL-002', vessel_name: 'MV Pacific Endurance',
    severity: 'suppressed', status: 'suppressed',
    title: 'False alarm suppressed — MV Pacific Endurance (VSL-002) · 3 days ago',
    description: 'Viscosity spiked to 96 cSt but cross-parameter check showed temperature and TAN stable. Auto-suppressed.',
    triggered_by: ['viscosity_cst'],
    confidence: 0.89, raised_at: new Date(Date.now() - 3 * 86400000).toISOString(),
    suppressed_reason: 'Single-parameter anomaly — cross-parameter signals stable',
    anomaly_confidence: 0.89,
    shap_values: [], trend_data: [readings[3]],
  },
];

const crew: CrewMember[] = [
  { crew_id: 'cr-001', name: 'Rajan Subramaniam', role: 'Chief Engineer',      available: true },
  { crew_id: 'cr-002', name: 'Mohammed Tahir',    role: '2nd Engineer',         available: true },
  { crew_id: 'cr-003', name: 'Priya Krishnan',    role: 'Engine Room Team A',   available: false, availability_note: 'On leave Apr 18' },
  { crew_id: 'cr-004', name: 'Anton Lebediev',    role: 'Engine Room Team B',   available: true },
];

const schedules: MaintenanceSchedule[] = [];

const scenarioState: ScenarioState = {
  active_scenario: 'a',
  replay_speed: 1,
  applied_at: new Date().toISOString(),
  applied_by: 'Vijay R.',
};

const dashboardStats: DashboardStats = {
  vessels_monitored: 3,
  active_alerts: 2,
  alert_breakdown: '1 urgent · 1 watch',
  false_alarms_suppressed: 1,
  false_alarm_note: 'Model correctly filtered',
  avg_health_score: 68,
  health_score_note: '↓ Down from 74',
  cost_avoidance: 126000,
  active_scenario_label: 'Flow A — gradual degradation',
  active_scenario_id: 'a',
};

const models: ModelArtefact[] = [
  {
    model_id: 'mdl-001', model_type: 'classifier', version: 'v1',
    trained_at: new Date().toISOString(), active: true,
    metrics: { f1_score: 0.924, precision: 0.978, recall: 0.875, accuracy: 0.924 },
    feature_importances: { viscosity_cst: 0.840, tan: 0.036, visc_temp_x: 0.021, fe_ppm: 0.011, visc_tan_x: 0.011 },
  },
  {
    model_id: 'mdl-002', model_type: 'regressor', version: 'v1',
    trained_at: new Date().toISOString(), active: true,
    metrics: { mae_days: 3.86, rmse_days: 5.43, r2: 0.974 },
    feature_importances: { visc_temp_x: 0.830, viscosity_cst: 0.085, tan: 0.028, service_life_frac: 0.017, fe_ppm: 0.009 },
  },
  {
    model_id: 'mdl-003', model_type: 'anomaly', version: 'v1',
    trained_at: new Date().toISOString(), active: true,
    metrics: { catch_rate: 0.948, false_suppression_rate: 0.036, contamination: 0.05 },
    feature_importances: {},
  },
];

const csvFiles: CsvFile[] = [
  { file_id: 'f001', filename: 'scenario_A_degradation_VSL001.csv', vessel_scope: 'VSL-001', file_type: 'scenario_replay', size_bytes: 145408, row_count: 4821, tags: ['Flow A', 'VSL-001'], uploaded_at: '2026-04-14T09:15:00Z', uploaded_by: 'Vijay R.' },
  { file_id: 'f002', filename: 'scenario_B_false_alarm_VSL002.csv', vessel_scope: 'VSL-002', file_type: 'scenario_replay', size_bytes: 100352, row_count: 3204, tags: ['Flow B', 'VSL-002'], uploaded_at: '2026-04-13T14:32:00Z', uploaded_by: 'Vijay R.' },
  { file_id: 'f003', filename: 'viscqai_hist_month_apr2026.csv',    vessel_scope: 'All vessels', file_type: 'system_export', size_bytes: 395264, row_count: 8820, tags: ['April 2026', 'All vessels'], uploaded_at: '2026-04-12T08:00:00Z', uploaded_by: 'System' },
  { file_id: 'f004', filename: 'manual_injection_VSL003_apr11.csv', vessel_scope: 'VSL-003', file_type: 'manual_upload', size_bytes: 4096, row_count: 12, tags: ['VSL-003', 'Manual'], uploaded_at: '2026-04-11T16:45:00Z', uploaded_by: 'Vijay R.' },
  { file_id: 'f005', filename: 'sensor_data_Q1_2026_all.csv',       vessel_scope: 'All vessels', file_type: 'sensor_data', size_bytes: 1258291, row_count: 22680, tags: ['Q1 2026', 'All vessels'], uploaded_at: '2026-04-01T00:00:00Z', uploaded_by: 'System' },
];

const historicalStats: HistoricalStats = {
  total_readings: 42, vessel_count: 3, avg_viscosity: 81.5, avg_tan: 2.1,
  replace_count: 12, watch_count: 18, healthy_count: 12,
  replace_pct: 29, watch_pct: 43, healthy_pct: 28,
};

const clStatus: ContinuousLearningStatus = {
  enabled: true, verified_count: 47, trigger_at: 200,
  last_retrain: undefined, model_version: 'v1',
};

export const MOCK = {
  user, vessels: vessels_a, readings, alerts, crew, schedules,
  scenarioState, dashboardStats, models, csvFiles,
  historicalStats, clStatus,
};

export { vessels_a as MOCK_VESSELS_A };
