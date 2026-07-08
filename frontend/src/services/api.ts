// ─────────────────────────────────────────────────────────────
// ViscQ.ai — API Service Layer
// Phase 2: All endpoints stubbed with mock data
// Phase 3: Change BASE_URL to point at Node.js API,
//          remove mock responses, live data flows through
// ─────────────────────────────────────────────────────────────

import axios, { AxiosInstance } from 'axios';
import {
  User, VesselSummary, SensorReading, Alert, MaintenanceSchedule,
  CrewMember, ScenarioState, ScenarioId, ModelArtefact, RetrainJob,
  CsvFile, HistoricalStats, DashboardStats, ContinuousLearningStatus,
  HistoricalView, OilParameter
} from '../types';
import { MOCK } from './mockData';

// ── CONFIG ────────────────────────────────────────────────────
// Phase 3: change this to your Node.js API URL
const BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:4000/api/v1';
const USE_MOCK  = process.env.REACT_APP_USE_MOCK !== 'false'; // true in Phase 2

const api: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('viscqai_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 globally — redirect to login
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('viscqai_token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// Helper: returns mock or calls real API
async function call<T>(mockValue: T, apiFn: () => Promise<T>): Promise<T> {
  if (USE_MOCK) return mockValue;
  return apiFn();
}

// ── AUTH ──────────────────────────────────────────────────────
export const authApi = {
  async login(email: string, password: string): Promise<{ token: string; user: User }> {
    if (USE_MOCK) {
      if (email && password) {
        return { token: 'mock-jwt-token-viscqai', user: MOCK.user };
      }
      throw new Error('Invalid credentials');
    }
    const res = await api.post('/auth/login', { email, password });
    return res.data.data;
  },

  async logout(): Promise<void> {
    if (!USE_MOCK) await api.post('/auth/logout');
    localStorage.removeItem('viscqai_token');
  },

  async me(): Promise<User> {
    return call(MOCK.user, async () => (await api.get('/auth/me')).data.data);
  },
};

// ── VESSELS ───────────────────────────────────────────────────
export const vesselApi = {
  async getAll(): Promise<VesselSummary[]> {
    return call(MOCK.vessels, async () => (await api.get('/vessels')).data.data);
  },

  async getOne(vesselId: string): Promise<VesselSummary> {
    return call(
      MOCK.vessels.find(v => v.vessel_id === vesselId) || MOCK.vessels[0],
      async () => (await api.get(`/vessels/${vesselId}`)).data.data
    );
  },

  async getTrend(vesselId: string, days = 14): Promise<SensorReading[]> {
    return call(
      MOCK.readings.filter(r => r.vessel_id === vesselId).slice(0, days * 4),
      async () => (await api.get(`/vessels/${vesselId}/trend`, { params: { days } })).data.data
    );
  },
};

// ── DASHBOARD ─────────────────────────────────────────────────
export const dashboardApi = {
  async getStats(): Promise<DashboardStats> {
    return call(MOCK.dashboardStats, async () => (await api.get('/dashboard/stats')).data.data);
  },
};

// ── SENSOR READINGS ───────────────────────────────────────────
export const readingsApi = {
  async getAll(params?: {
    vessel_id?: string;
    from?: string;
    to?: string;
    status?: string;
    limit?: number;
    page?: number;
  }): Promise<{ data: SensorReading[]; total: number }> {
    return call(
      { data: MOCK.readings, total: MOCK.readings.length },
      async () => (await api.get('/readings', { params })).data
    );
  },

  async injectReading(reading: Partial<SensorReading>): Promise<{ reading_id: string }> {
    return call(
      { reading_id: 'mock-reading-' + Date.now() },
      async () => (await api.post('/readings', reading)).data.data
    );
  },

  async bulkUpload(file: File): Promise<{ job_id: string; status: string }> {
    if (USE_MOCK) return { job_id: 'mock-job-' + Date.now(), status: 'queued' };
    const form = new FormData();
    form.append('file', file);
    const res = await api.post('/readings/bulk', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data;
  },

  async getHistorical(params: {
    vessel_id?: string;
    view: HistoricalView;
    date: string;
  }): Promise<{ readings: SensorReading[]; stats: HistoricalStats }> {
    return call(
      { readings: MOCK.readings.slice(0, 30), stats: MOCK.historicalStats },
      async () => (await api.get('/readings/history', { params })).data.data
    );
  },

  // Phase 3 continuous learning: lab / SME-verified reading
  async submitLabReading(reading: Partial<SensorReading> & {
    sme_verified: boolean;
    lab_reading: boolean;
    reading_source: 'lab';
  }): Promise<{ reading_id: string; cl_status: string }> {
    return call(
      { reading_id: 'mock-lab-' + Date.now(), cl_status: 'pending' },
      async () => (await api.post('/readings', reading)).data.data
    );
  },
};

// ── ALERTS ───────────────────────────────────────────────────
export const alertsApi = {
  async getAll(params?: { vessel_id?: string; status?: string }): Promise<Alert[]> {
    return call(MOCK.alerts, async () => (await api.get('/alerts', { params })).data.data);
  },

  async acknowledge(alertId: string, acknowledgedBy: string): Promise<void> {
    if (!USE_MOCK) await api.patch(`/alerts/${alertId}/acknowledge`, { acknowledged_by: acknowledgedBy });
  },
};

// ── SCHEDULES ─────────────────────────────────────────────────
export const scheduleApi = {
  async getAll(params?: { vessel_id?: string; status?: string }): Promise<MaintenanceSchedule[]> {
    return call(MOCK.schedules, async () => (await api.get('/schedules', { params })).data.data);
  },

  async create(schedule: Omit<MaintenanceSchedule, 'schedule_id' | 'created_at'>): Promise<MaintenanceSchedule> {
    return call(
      { ...schedule, schedule_id: 'mock-sched-' + Date.now(), created_at: new Date().toISOString() },
      async () => (await api.post('/schedules', schedule)).data.data
    );
  },

  async update(scheduleId: string, updates: Partial<MaintenanceSchedule>): Promise<MaintenanceSchedule> {
    return call(
      MOCK.schedules[0],
      async () => (await api.patch(`/schedules/${scheduleId}`, updates)).data.data
    );
  },

  async cancel(scheduleId: string): Promise<void> {
    if (!USE_MOCK) await api.delete(`/schedules/${scheduleId}`);
  },

  async getCrew(): Promise<CrewMember[]> {
    return call(MOCK.crew, async () => (await api.get('/crew')).data.data);
  },
};

// ── SCENARIOS ─────────────────────────────────────────────────
export const scenarioApi = {
  async getActive(): Promise<ScenarioState> {
    return call(MOCK.scenarioState, async () => (await api.get('/scenarios/active')).data.data);
  },

  async apply(scenario: ScenarioId, speed: number): Promise<ScenarioState> {
    const newState: ScenarioState = {
      active_scenario: scenario,
      replay_speed: speed,
      applied_at: new Date().toISOString(),
      applied_by: 'Vijay R.',
    };
    return call(newState, async () => (await api.post('/scenarios/apply', { scenario, speed })).data.data);
  },

  async reset(): Promise<ScenarioState> {
    return call(MOCK.scenarioState, async () => (await api.post('/scenarios/reset')).data.data);
  },
};

// ── MODELS ────────────────────────────────────────────────────
export const modelsApi = {
  async getAll(): Promise<ModelArtefact[]> {
    return call(MOCK.models, async () => (await api.get('/models')).data.data);
  },

  async retrain(modelType: 'all' | 'classifier' | 'regressor' | 'anomaly'): Promise<RetrainJob> {
    const job: RetrainJob = {
      job_id: 'job-' + Date.now(),
      model_type: modelType,
      status: 'queued',
      progress: 0,
      message: 'Loading dataset…',
    };
    return call(job, async () => (await api.post('/models/retrain', { model_type: modelType })).data.data);
  },

  async getContinuousLearningStatus(): Promise<ContinuousLearningStatus> {
    return call(MOCK.clStatus, async () => (await api.get('/models/continuous-learning')).data.data);
  },

  async updateAnomalyThreshold(contamination: number): Promise<{ success: boolean }> {
    return call({ success: true }, async () =>
      (await api.patch('/models/anomaly/threshold', { contamination })).data.data
    );
  },
};

// ── CSV FILES ─────────────────────────────────────────────────
export const csvApi = {
  async getAll(params?: { vessel?: string; type?: string; search?: string }): Promise<CsvFile[]> {
    return call(MOCK.csvFiles, async () => (await api.get('/uploads', { params })).data.data);
  },

  async upload(file: File): Promise<CsvFile> {
    if (USE_MOCK) {
      const mock: CsvFile = {
        file_id: 'file-' + Date.now(),
        filename: file.name,
        vessel_scope: 'All vessels',
        file_type: 'manual_upload',
        size_bytes: file.size,
        row_count: 0,
        tags: ['Manual upload'],
        uploaded_at: new Date().toISOString(),
        uploaded_by: 'Vijay R.',
      };
      return mock;
    }
    const form = new FormData();
    form.append('file', file);
    return (await api.post('/uploads', form, { headers: { 'Content-Type': 'multipart/form-data' } })).data.data;
  },

  async download(fileId: string, filename: string): Promise<void> {
    if (USE_MOCK) {
      const blob = new Blob([`vessel_id,timestamp,viscosity_cst\nSample data for ${filename}`], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename; a.click();
      return;
    }
    const res = await api.get(`/uploads/${fileId}/download`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
  },

  async delete(fileId: string): Promise<void> {
    if (!USE_MOCK) await api.delete(`/uploads/${fileId}`);
  },
};

// ── USER / PROFILE ────────────────────────────────────────────
export const userApi = {
  async updateProfile(userId: string, updates: Partial<User>): Promise<User> {
    return call({ ...MOCK.user, ...updates }, async () =>
      (await api.patch(`/users/${userId}`, updates)).data.data
    );
  },
};

export default api;
