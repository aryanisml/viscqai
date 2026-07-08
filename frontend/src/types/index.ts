// ─────────────────────────────────────────────────────────────
// ViscQ.ai — Core TypeScript Types
// ─────────────────────────────────────────────────────────────

// ── AUTH ─────────────────────────────────────────────────────
export interface User {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'operator' | 'viewer';
  organisation: string;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
}

// ── VESSELS ──────────────────────────────────────────────────
export type HealthStatus = 'healthy' | 'watch' | 'replace' | 'unknown';

export interface VesselSummary {
  vessel_id: string;
  vessel_name: string;
  vessel_type: string;
  engine_model: string;
  health_status: HealthStatus;
  health_score: number;          // 0–100
  days_to_replacement: number | null;
  replacement_within_14d: boolean;
  latest_reading: SensorReading | null;
  shap_values: ShapValue[];
  active: boolean;
}

export interface ShapValue {
  feature: string;
  label: string;
  value: number;               // 0–1 importance
}

// ── SENSOR READINGS ───────────────────────────────────────────
export type ReadingSource = 'sensor' | 'lab' | 'manual';
export type ScenarioTag = 'normal' | 'degrading' | 'watch' | 'false_alarm' | 'sensor_gap';

export interface SensorReading {
  reading_id?: string;
  vessel_id: string;
  vessel_name: string;
  vessel_type: string;
  engine_model: string;
  recorded_at: string;          // ISO 8601
  reading_source: ReadingSource;
  viscosity_cst: number | null;
  temperature_c: number | null;
  tan: number | null;
  fe_ppm: number | null;
  cu_ppm: number | null;
  water_pct: number | null;
  base_number: number | null;
  engine_hours: number;
  service_life_frac?: number;
  sensor_gap: boolean;
  oil_change_event: boolean;
  false_alarm_flag: boolean;
  scenario_tag: ScenarioTag;
  health_status: HealthStatus;
  days_to_replacement: number | null;
  replacement_within_14d: boolean;
  sme_verified: boolean;
  lab_reading: boolean;
}

// All 8 oil parameters
export type OilParameter =
  | 'viscosity_cst'
  | 'temperature_c'
  | 'tan'
  | 'fe_ppm'
  | 'cu_ppm'
  | 'water_pct'
  | 'base_number'
  | 'engine_hours';

export interface ParameterMeta {
  key: OilParameter;
  label: string;
  unit: string;
  watchThreshold: number;
  replaceThreshold: number;
  direction: 'up' | 'down';   // up = higher is worse; down = lower is worse (BN)
  description: string;
}

export const PARAMETER_META: ParameterMeta[] = [
  { key: 'viscosity_cst', label: 'Viscosity',       unit: 'cSt', watchThreshold: 80,   replaceThreshold: 90,   direction: 'up',   description: 'Kinematic viscosity at 40°C' },
  { key: 'temperature_c', label: 'Temperature',      unit: '°C',  watchThreshold: 85,   replaceThreshold: 95,   direction: 'up',   description: 'Oil sump temperature' },
  { key: 'tan',           label: 'Total Acid Number',unit: '',    watchThreshold: 1.8,  replaceThreshold: 3.0,  direction: 'up',   description: 'Oxidation and acidity indicator' },
  { key: 'fe_ppm',        label: 'Fe particles',     unit: 'ppm', watchThreshold: 30,   replaceThreshold: 50,   direction: 'up',   description: 'Iron wear debris' },
  { key: 'cu_ppm',        label: 'Cu particles',     unit: 'ppm', watchThreshold: 15,   replaceThreshold: 20,   direction: 'up',   description: 'Copper from bearing shells' },
  { key: 'water_pct',     label: 'Water content',    unit: '%',   watchThreshold: 0.30, replaceThreshold: 0.50, direction: 'up',   description: 'Water contamination' },
  { key: 'base_number',   label: 'Base Number',      unit: '',    watchThreshold: 25,   replaceThreshold: 15,   direction: 'down', description: 'Alkalinity reserve' },
  { key: 'engine_hours',  label: 'Engine hours',     unit: 'hrs', watchThreshold: 1500, replaceThreshold: 2200, direction: 'up',   description: 'Hours since last oil change' },
];

// ── ALERTS ───────────────────────────────────────────────────
export type AlertSeverity = 'urgent' | 'watch' | 'suppressed';
export type AlertStatus = 'active' | 'acknowledged' | 'resolved' | 'suppressed';

export interface Alert {
  alert_id: string;
  vessel_id: string;
  vessel_name: string;
  severity: AlertSeverity;
  status: AlertStatus;
  title: string;
  description: string;
  triggered_by: string[];      // parameter names
  confidence: number;          // 0–1
  raised_at: string;
  acknowledged_at?: string;
  acknowledged_by?: string;
  suppressed_reason?: string;
  anomaly_confidence?: number;
  shap_values: ShapValue[];
  trend_data?: SensorReading[];
}

// ── MAINTENANCE SCHEDULE ─────────────────────────────────────
export type SchedulePriority = 'urgent' | 'high' | 'normal';
export type ScheduleStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled';

export interface MaintenanceSchedule {
  schedule_id: string;
  vessel_id: string;
  vessel_name: string;
  priority: SchedulePriority;
  scheduled_date: string;       // ISO date
  time_slot: string;
  estimated_duration: string;
  port_location: string;
  assigned_crew: CrewMember[];
  notes: string;
  status: ScheduleStatus;
  created_at: string;
  created_by: string;
}

export interface CrewMember {
  crew_id: string;
  name: string;
  role: string;
  available: boolean;
  availability_note?: string;
}

// ── SCENARIOS ────────────────────────────────────────────────
export type ScenarioId = 'a' | 'b' | 'c';

export interface ScenarioState {
  active_scenario: ScenarioId;
  replay_speed: number;         // 0.5, 1, 2, 5, 10
  applied_at: string;
  applied_by: string;
}

export interface DemoScenario {
  id: ScenarioId;
  label: string;
  title: string;
  description: string;
  narrative: string;
  color: string;
  pillClass: string;
}

// ── MODELS ───────────────────────────────────────────────────
export interface ModelArtefact {
  model_id: string;
  model_type: 'classifier' | 'regressor' | 'anomaly';
  version: string;
  trained_at: string;
  metrics: Record<string, number>;
  active: boolean;
  feature_importances: Record<string, number>;
}

export interface RetrainJob {
  job_id: string;
  model_type: string;
  status: 'queued' | 'running' | 'complete' | 'failed';
  progress: number;             // 0–100
  message: string;
  started_at?: string;
  completed_at?: string;
}

// ── CSV FILES ─────────────────────────────────────────────────
export interface CsvFile {
  file_id: string;
  filename: string;
  vessel_scope: string;
  file_type: 'sensor_data' | 'scenario_replay' | 'manual_upload' | 'system_export';
  size_bytes: number;
  row_count: number;
  tags: string[];
  uploaded_at: string;
  uploaded_by: string;
}

// ── HISTORICAL DATA ───────────────────────────────────────────
export type HistoricalView = 'day' | 'month' | 'year';

export interface HistoricalStats {
  total_readings: number;
  vessel_count: number;
  avg_viscosity: number;
  avg_tan: number;
  replace_count: number;
  watch_count: number;
  healthy_count: number;
  replace_pct: number;
  watch_pct: number;
  healthy_pct: number;
}

// ── DASHBOARD ─────────────────────────────────────────────────
export interface DashboardStats {
  vessels_monitored: number;
  active_alerts: number;
  alert_breakdown: string;
  false_alarms_suppressed: number;
  false_alarm_note: string;
  avg_health_score: number;
  health_score_note: string;
  cost_avoidance: number;
  active_scenario_label: string;
  active_scenario_id: ScenarioId;
}

// ── API RESPONSES ─────────────────────────────────────────────
export interface ApiResponse<T> {
  data: T;
  message?: string;
  status: 'success' | 'error';
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

// ── CONTINUOUS LEARNING ───────────────────────────────────────
export interface ContinuousLearningStatus {
  enabled: boolean;
  verified_count: number;
  trigger_at: number;
  last_retrain?: string;
  model_version: string;
}
